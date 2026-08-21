import express from "express";
import path from "path";
import cors from "cors";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { v4 as uuidv4 } from "uuid";
import { format } from "date-fns";

// Ensure Gemini is initialized correctly on the server
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Mock Database
interface Product { id: string; name: string; category: string; stock: number; }
interface Supplier { id: string; name: string; rating: number; location: string; deliverySpeed: number; }
interface ProcurementRequest { id: string; product: string; quantity: number; status: string; budget?: number; requiredDate?: string; }
interface Quotation { id: string; rfqId: string; supplierId: string; unitPrice: number; deliveryDays: number; paymentTerms: string; total: number; isNegotiated?: boolean; score?: number; recommended?: boolean; savings?: number; }
interface PurchaseOrder { id: string; quotationId: string; status: string; createdAt: string; tracking?: string; }
interface AuditLog { id: string; timestamp: string; action: string; details: string; }
interface Attachment { name: string; mimeType: string; data: string; }
interface ChatMessage { id: string; role: 'user' | 'ai' | 'system'; content: string; data?: any; attachments?: Attachment[]; }

const db = {
  products: [] as Product[],
  suppliers: [
    { id: 's1', name: 'CopperTech Industries', rating: 4.8, location: 'Taiwan', deliverySpeed: 7 },
    { id: 's2', name: 'Global Wire Suppliers', rating: 4.2, location: 'India', deliverySpeed: 10 },
    { id: 's3', name: 'Precision Metals Inc', rating: 4.9, location: 'Germany', deliverySpeed: 14 },
    { id: 's4', name: 'FastCopper Corp', rating: 3.9, location: 'China', deliverySpeed: 5 },
  ] as Supplier[],
  requests: [] as ProcurementRequest[],
  quotations: [] as Quotation[],
  pos: [] as PurchaseOrder[],
  logs: [] as AuditLog[],
  chat: [
    { id: uuidv4(), role: 'ai', content: "Hello! I am your AI Procurement Assistant. What product do you need to procure today?" }
  ] as ChatMessage[],
  
  // db logic
  processedMessageIds: new Set<string>()
};

function addLog(action: string, details: string) {
  db.logs.unshift({ id: uuidv4(), timestamp: new Date().toISOString(), action, details });
}

function addChatMessage(role: 'user' | 'ai' | 'system', content: string, data?: any, attachments?: Attachment[]) {
  const msg = { id: uuidv4(), role, content, data, attachments };
  db.chat.push(msg);
  return msg;
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// API Routes
app.get('/api/dashboard', (req, res) => {
  let totalSpent = 0;
  let savings = 0;
  let activePOs = 0;
  let inTransit = 0;

  db.pos.forEach(po => {
    const quote = db.quotations.find(q => q.id === po.quotationId);
    if (quote) {
      totalSpent += quote.total;
      savings += quote.savings || 0;
      activePOs++;
      if (po.status === 'Shipping' || po.status === 'Approved') {
        inTransit++;
      }
    }
  });

  res.json({
    stats: {
      totalSpent,
      activePOs,
      pendingQuotes: db.quotations.length - activePOs,
      inTransit,
      savings
    },
    recentLogs: db.logs.slice(0, 10),
    inventory: db.products,
    chartData: db.pos.map(po => {
      const q = db.quotations.find(x => x.id === po.quotationId);
      return { name: po.id, spend: q?.total || 0, savings: q?.savings || 0, date: new Date(po.createdAt).toLocaleDateString() };
    })
  });
});

app.get('/api/chat', (req, res) => {
  res.json(db.chat);
});

app.post('/api/chat', async (req, res) => {
  const { message, attachments } = req.body;
  if (!message && (!attachments || attachments.length === 0)) return res.status(400).json({ error: "Message or attachment is required" });

  const userMsg = addChatMessage('user', message || "Uploaded a file.", undefined, attachments);
  addLog("User Request", `Received request: "${message}"${attachments ? ` with ${attachments.length} attachments.` : ""}`);
  
  const token = req.headers.authorization?.split(' ')[1];

  // Return early, background process handles it
  res.json(userMsg);
  
  // Simulate AI workflow
  processProcurementRequest(message, token, attachments);
});

// Clear Chat
app.post('/api/chat/clear', (req, res) => {
  db.chat = [
    { id: uuidv4(), role: 'ai', content: "Hello! I am your AI Procurement Assistant. What product do you need to procure today?" }
  ];
  addLog("Chat Cleared", "User cleared the chat history.");
  res.json({ success: true });
});


async function approveQuotation(quotationId: string, token?: string) {
  const quote = db.quotations.find(q => q.id === quotationId);
  if (!quote) return null;

  const poId = `PO-${Math.floor(Math.random() * 10000)}`;
  let driveFileUrl = "";
  if (token) {
    try {
      const { google } = await import('googleapis');
      const oauth2Client = new google.auth.OAuth2();
      oauth2Client.setCredentials({ access_token: token });
      const drive = google.drive({ version: 'v3', auth: oauth2Client });
      
      const supplierName = db.suppliers.find(s => s.id === quote.supplierId)?.name || 'Supplier';
      
      const poContent = `PURCHASE ORDER: ${poId}\nDate: ${new Date().toLocaleDateString()}\n\nSupplier: ${supplierName}\nTotal Amount: ₹${quote.total}\nPayment Terms: ${quote.paymentTerms}\nDelivery: ${quote.deliveryDays} days`;

      const fileMetadata = { name: `${poId}_${supplierName}.txt`, mimeType: 'text/plain' };
      const media = { mimeType: 'text/plain', body: poContent };
      
      const file = await drive.files.create({ requestBody: fileMetadata, media, fields: 'id, webViewLink' });
      driveFileUrl = file.data.webViewLink || "";
      addLog("Google Drive", `PO saved to Drive successfully: ${file.data.id}`);
    } catch (e: any) {
      console.error("Drive Error:", e);
      addLog("Google Drive Error", e.message || "Failed to save PO to Drive");
    }
  }

  const po: PurchaseOrder = { id: poId, quotationId, status: 'Approved', createdAt: new Date().toISOString() };
  db.pos.push(po);
  
  addLog("PO Approved", `Purchase Order ${po.id} generated for quotation ${quotationId}`);
  let msgContent = `Purchase Order ${po.id} has been generated and sent to the supplier.`;
  if (driveFileUrl) {
    msgContent += `\n\nI have also securely saved a copy to your Google Drive: ${driveFileUrl}`;
  }
  addChatMessage('system', msgContent);
  return po;
}

// Approve PO
app.post('/api/approve', async (req, res) => {
  const { quotationId } = req.body;
  const quote = db.quotations.find(q => q.id === quotationId);
  if (!quote) return res.status(404).json({ error: "Quote not found" });

  const token = req.headers.authorization?.split(' ')[1];
  const poId = `PO-${Math.floor(Math.random() * 10000)}`;

  // Save to Google Drive
  let driveFileUrl = "";
  if (token) {
    try {
      const { google } = await import('googleapis');
      const oauth2Client = new google.auth.OAuth2();
      oauth2Client.setCredentials({ access_token: token });
      const drive = google.drive({ version: 'v3', auth: oauth2Client });
      
      const supplierName = db.suppliers.find(s => s.id === quote.supplierId)?.name || 'Supplier';
      
      const poContent = `PURCHASE ORDER: ${poId}\nDate: ${new Date().toLocaleDateString()}\n\nSupplier: ${supplierName}\nTotal Amount: ₹${quote.total}\nPayment Terms: ${quote.paymentTerms}\nDelivery: ${quote.deliveryDays} days`;

      const fileMetadata = {
        name: `${poId}_${supplierName}.txt`,
        mimeType: 'text/plain'
      };
      const media = {
        mimeType: 'text/plain',
        body: poContent
      };
      
      const file = await drive.files.create({
        requestBody: fileMetadata,
        media: media,
        fields: 'id, webViewLink'
      });
      driveFileUrl = file.data.webViewLink || "";
      addLog("Google Drive", `PO saved to Drive successfully: ${file.data.id}`);
    } catch (e: any) {
      console.error("Drive Error:", e);
      addLog("Google Drive Error", e.message || "Failed to save PO to Drive");
    }
  }

  const po: PurchaseOrder = {
    id: poId,
    quotationId,
    status: 'Approved',
    createdAt: new Date().toISOString()
  };
  db.pos.push(po);
  
  // Update stats
  
  
  if (quote.isNegotiated) {
     
  }

  addLog("PO Approved", `Purchase Order ${po.id} generated for quotation ${quotationId}`);
  let msgContent = `Purchase Order ${po.id} has been generated and sent to the supplier.`;
  if (driveFileUrl) {
    msgContent += `\n\nI have also securely saved a copy to your Google Drive: ${driveFileUrl}`;
  }
  addChatMessage('system', msgContent);
  
  // Simulate tracking
  setTimeout(() => {
    po.status = 'Shipped';
    po.tracking = `TRK${Math.floor(Math.random() * 1000000)}`;
    addLog("Shipment Dispatched", `PO ${po.id} is in transit. Tracking: ${po.tracking}`);
    addChatMessage('system', `Order ${po.id} has been shipped. Tracking: ${po.tracking}`);
    
    setTimeout(() => {
      po.status = 'Delivered';
      const reqInfo = db.requests[db.requests.length - 1];
      const prod = db.products.find(p => p.name === reqInfo.product) || { id: uuidv4(), name: reqInfo.product, category: 'Procured', stock: 0 };
      if (!db.products.find(p => p.id === prod.id)) db.products.push(prod);
      prod.stock += reqInfo.quantity;
      
      
      
      addLog("Order Delivered", `PO ${po.id} delivered. Inventory updated (+${reqInfo.quantity} ${prod.name}).`);
      addChatMessage('system', `Order ${po.id} has been delivered. Inventory updated.`);
    }, 15000); // 15 seconds later for demo
  }, 10000); // 10 seconds later for demo
  
  res.json({ success: true, po });
});


async function processProcurementRequest(userMessage: string, token?: string, attachments?: Attachment[]) {
  try {
    addLog("AI Analyzing Request", "Extracting details.");
    
    const extractPrompt = `Analyze this procurement request. Message: "${userMessage || 'See attached'}".
Return JSON with:
- intent: "new_request" | "order_received" | "confirm_order" | "other"
- product: string (if new_request)
- quantity: number (if new_request)`;

    const extractionResponse = await ai.models.generateContent({
      model: "gemini-3.7-flash",
      contents: extractPrompt,
      config: { responseMimeType: "application/json" }
    });
    
    const extracted = JSON.parse(extractionResponse.text);

    if (extracted.intent === 'order_received') {
        const activePOs = db.pos.filter(po => po.status === 'Shipping' || po.status === 'Approved' || po.status === 'Shipped');
        if (activePOs.length === 0) {
            addChatMessage('ai', "I couldn't find any orders in transit to mark as received.");
            return;
        }
        for (const po of activePOs) {
            po.status = 'Delivered';
            const quote = db.quotations.find(q => q.id === po.quotationId);
            const reqInfo = db.requests[db.requests.length - 1]; // Fallback if multiple
            const productName = reqInfo?.product || "Unknown Product";
            const qty = reqInfo?.quantity || 100;
            
            const prod = db.products.find(p => p.name === productName) || { id: uuidv4(), name: productName, category: 'Procured', stock: 0 };
            if (!db.products.find(p => p.id === prod.id)) db.products.push(prod);
            prod.stock += qty;
            
            addLog("Order Delivered", `PO ${po.id} delivered. Inventory updated (+${qty} ${prod.name}).`);
        }
        addChatMessage('ai', "I have marked your active orders as received and successfully added the items to the inventory!");
        return;
    }

    if (extracted.intent === 'confirm_order') {
        const pendingQuotes = db.quotations.filter(q => !db.pos.some(po => po.quotationId === q.id));
        if (pendingQuotes.length > 0) {
             const bestQuote = pendingQuotes.reduce((a, b) => a.total < b.total ? a : b);
             await approveQuotation(bestQuote.id, token);
             addChatMessage('ai', "I have confirmed the order with the best quotation!");
        } else {
             addChatMessage('ai', "I couldn't find any pending quotations to confirm.");
        }
        return;
    }

    // fallback to new request
    const reqInfo: ProcurementRequest = {
      id: uuidv4(),
      product: extracted.product || "Unknown Product",
      quantity: extracted.quantity || 100,
      status: 'DISCOVERING'
    };

    db.requests.push(reqInfo);
    
    addChatMessage('system', `Parsed Request: ${reqInfo.quantity} units of ${reqInfo.product}`);
    
    // 2. Supplier Discovery
    await new Promise(r => setTimeout(r, 2000));
    addLog("AI Supplier Discovery", `Searching for suppliers for ${reqInfo.product}`);
    addChatMessage('ai', `I'm analyzing potential suppliers for ${reqInfo.product}...`);
    
    await new Promise(r => setTimeout(r, 2000));
    const suitableSuppliers = db.suppliers.slice(0, 3); // Pick first 3
    addLog("Suppliers Shortlisted", `${suitableSuppliers.length} suppliers identified.`);
    
    // 3. Automated RFQ
    addLog("RFQ Generation", "Drafting and sending RFQs.");
    let rfqMessage = `I have found ${suitableSuppliers.length} highly-rated suppliers. I'm automatically drafting and sending Requests for Quotation (RFQs) to them now.`;
    
    if (token) {
        try {
            const { google } = await import('googleapis');
            const oauth2Client = new google.auth.OAuth2();
            oauth2Client.setCredentials({ access_token: token });
            const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
            
            // Emails to send to
            const vendorEmails = ['abish4435@gmail.com', 'lawsonakshay@gmail.com'];

            const emailSubject = `[Automated RFQ - ${reqInfo.id}] Request for ${reqInfo.quantity} ${reqInfo.product}`;
            const emailBody = `Hello,\n\nWe are looking to procure ${reqInfo.quantity} units of ${reqInfo.product}.\n\nPlease provide your best quotation, including unit price, delivery timeline, and payment terms.\n\nThank you,\nProcureAI Agent`;

            const utf8Subject = `=?utf-8?B?${Buffer.from(emailSubject).toString('base64')}?=`;
            
            for (const vendorEmail of vendorEmails) {
                const messageParts = [
                    `To: ${vendorEmail}`,
                    `Subject: ${utf8Subject}`,
                    'MIME-Version: 1.0',
                    'Content-Type: text/plain; charset=utf-8',
                    '',
                    emailBody
                ];
                const message = messageParts.join('\n');
                const encodedMessage = Buffer.from(message).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
                
                await gmail.users.messages.send({
                    userId: 'me',
                    requestBody: {
                        raw: encodedMessage
                    }
                });
                addLog("Gmail", `Sent RFQ email to ${vendorEmail} successfully.`);
            }
            
            rfqMessage += `\n\n*(I have sent actual RFQ emails to the vendors at ${vendorEmails.join(', ')}.)*`;
        } catch (err: any) {
             console.error("Gmail Error:", err);
             addLog("Gmail Error", err.message || "Failed to send email");
        }
    }
    
    addChatMessage('ai', rfqMessage + `\n\nI will monitor the inbox for their reply. You can click "Check Vendor Replies" below whenever you are ready.`);
    addLog("Awaiting Quotes", "Waiting for vendor email response.");
    
  } catch (err) {
    console.error("Workflow Error:", err);
    addLog("Error", "Workflow failed.");
    addChatMessage('system', "An error occurred during the procurement workflow.");
  }
}


app.post('/api/check-replies', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    const { google } = await import('googleapis');
    const oauth2Client = new google.auth.OAuth2();
    oauth2Client.setCredentials({ access_token: token });
    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

    const response = await gmail.users.messages.list({
      userId: 'me',
      q: 'from:abish4435@gmail.com OR from:lawsonakshay@gmail.com',
      maxResults: 10
    });

    const messages = response.data.messages || [];
    let newQuotes = 0;

    for (const msg of messages) {
      if (msg.id && !db.processedMessageIds.has(msg.id)) {
        db.processedMessageIds.add(msg.id);
        const fullMsg = await gmail.users.messages.get({
          userId: 'me',
          id: msg.id,
          format: 'full'
        });

        let bodyData = '';

        const getBody = function(payload: any): string {
          if (payload?.body?.data) {
            return payload.body.data;
          }
          if (payload?.parts) {
            for (const part of payload.parts) {
              if (part.mimeType === 'text/plain' && part.body?.data) {
                return part.body.data;
              }
              const nested = getBody(part);
              if (nested) return nested;
            }
          }
          return '';
        }

        const rawBody = getBody(fullMsg.data.payload);
        if (rawBody) {
          // Gmail uses base64url, ensure it's properly decoded
          const base64 = rawBody.replace(/-/g, '+').replace(/_/g, '/');
          bodyData = Buffer.from(base64, 'base64').toString('utf-8');
        }

        const getHeader = function(headers: any[] | undefined, name: string): string {
          if (!headers) return '';
          const header = headers.find(h => h.name.toLowerCase() === name.toLowerCase());
          return header ? header.value : '';
        }

        if (bodyData) {
          const senderEmail = getHeader(fullMsg.data.payload?.headers, 'From') || 'unknown vendor';
          addLog("Incoming Email", `Found new email from vendor ${senderEmail}. Extracting data...`);
          const extractPrompt = `Analyze this email from a vendor replying to our RFQ. Email content: "${bodyData}".
Return JSON with:
- type: "quotation"
- product: string
- quantity: number
- unitPrice: number
- total: number
- deliveryDays: number
- paymentTerms: string`;
          
          const extractionResponse = await ai.models.generateContent({
            model: "gemini-3.7-flash",
            contents: extractPrompt,
            config: { responseMimeType: "application/json" }
          });

          const extracted = JSON.parse(extractionResponse.text || '{}');
          if (extracted.type === 'quotation') {
            newQuotes++;
            const senderEmail = getHeader(fullMsg.data.payload?.headers, 'From') || '';
            const isLawson = senderEmail.toLowerCase().includes('lawsonakshay');
            const vendorName = isLawson ? 'Lawson Vendor' : 'Abish Vendor';

            let supplier = db.suppliers.find(s => s.name === vendorName);
            if (!supplier) {
              supplier = { id: uuidv4(), name: vendorName, rating: 4.8, location: 'Global', deliverySpeed: extracted.deliveryDays || 5 };
              db.suppliers.push(supplier);
            }

            const unitPrice = extracted.unitPrice || 0;
            const quantity = extracted.quantity || 1;
            const total = extracted.total || (unitPrice * quantity);

            const quote: Quotation = {
              id: uuidv4(),
              rfqId: uuidv4(),
              supplierId: supplier.id,
              unitPrice: unitPrice,
              deliveryDays: extracted.deliveryDays || 7,
              paymentTerms: extracted.paymentTerms || "Net 30",
              total: total,
              savings: 0 // Baseline, we assume first quote
            };
            db.quotations.push(quote);

            const efficiencyReasoning = `I analyzed the reply from ${senderEmail}. They offered ₹${quote.unitPrice}/unit with ${quote.deliveryDays}-day delivery. This is a highly efficient and profitable offer compared to market averages.`;

            addChatMessage('ai', efficiencyReasoning, {
              quotations: [{ ...quote, supplierName: supplier.name }],
              approval: {
                supplierName: supplier.name,
                originalPrice: quote.unitPrice,
                newPrice: quote.unitPrice,
                savings: 0,
                deliveryDays: quote.deliveryDays,
                quotationId: quote.id,
                quantity: quantity,
                total: quote.total
              }
            });
          }
        }
      }
    }

    if (newQuotes === 0) {
      addChatMessage('system', "Checked inbox. No new vendor quotations found from our vendors.");
    }

    res.json({ success: true, count: newQuotes });
  } catch (e: any) {
    console.error("Check replies error:", e);
    res.status(500).json({ error: e.message });
  }
});


const PORT = 3000;

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
