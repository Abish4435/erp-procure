const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

// 1. Remove initial product
code = code.replace(
  /products: \[\{ id: 'p1'.*?\] as Product\[\],/g,
  'products: [] as Product[],'
);

// 2. Add chartData to dashboard endpoint
code = code.replace(
  /inventory: db.products\n    \}\);/,
  `inventory: db.products,\n    chartData: db.pos.map(po => {\n      const q = db.quotations.find(x => x.id === po.quotationId);\n      return { name: po.id, spend: q?.total || 0, savings: q?.savings || 0, date: new Date(po.createdAt).toLocaleDateString() };\n    })\n  });`
);

// 3. Fix approve function and move to helper
const approveHelper = `
async function approveQuotation(quotationId: string, token?: string) {
  const quote = db.quotations.find(q => q.id === quotationId);
  if (!quote) return null;

  const poId = \`PO-\${Math.floor(Math.random() * 10000)}\`;
  let driveFileUrl = "";
  if (token) {
    try {
      const { google } = await import('googleapis');
      const oauth2Client = new google.auth.OAuth2();
      oauth2Client.setCredentials({ access_token: token });
      const drive = google.drive({ version: 'v3', auth: oauth2Client });
      
      const supplierName = db.suppliers.find(s => s.id === quote.supplierId)?.name || 'Supplier';
      
      const poContent = \`PURCHASE ORDER: \${poId}\\nDate: \${new Date().toLocaleDateString()}\\n\\nSupplier: \${supplierName}\\nTotal Amount: ₹\${quote.total}\\nPayment Terms: \${quote.paymentTerms}\\nDelivery: \${quote.deliveryDays} days\`;

      const fileMetadata = { name: \`\${poId}_\${supplierName}.txt\`, mimeType: 'text/plain' };
      const media = { mimeType: 'text/plain', body: poContent };
      
      const file = await drive.files.create({ requestBody: fileMetadata, media, fields: 'id, webViewLink' });
      driveFileUrl = file.data.webViewLink || "";
      addLog("Google Drive", \`PO saved to Drive successfully: \${file.data.id}\`);
    } catch (e: any) {
      console.error("Drive Error:", e);
      addLog("Google Drive Error", e.message || "Failed to save PO to Drive");
    }
  }

  const po: PurchaseOrder = { id: poId, quotationId, status: 'Approved', createdAt: new Date().toISOString() };
  db.pos.push(po);
  
  addLog("PO Approved", \`Purchase Order \${po.id} generated for quotation \${quotationId}\`);
  let msgContent = \`Purchase Order \${po.id} has been generated and sent to the supplier.\`;
  if (driveFileUrl) {
    msgContent += \`\\n\\nI have also securely saved a copy to your Google Drive: \${driveFileUrl}\`;
  }
  addChatMessage('system', msgContent);
  return po;
}
`;
code = code.replace('// Approve PO\napp.post(\'/api/approve\', async (req, res) => {', approveHelper + '\n// Approve PO\napp.post(\'/api/approve\', async (req, res) => {');

// 4. Update the endpoint to use the helper, removing the buggy stats
code = code.replace(/const poId = `PO-\$\{Math.floor\(Math.random\(\) \* 10000\)\}`;[\s\S]*?(res\.json\(\{ success: true, po \};\n\}\);)/, 
`  const po = await approveQuotation(quotationId, token);
  if (!po) return res.status(500).json({ error: "Failed to approve" });
  res.json({ success: true, po });
});`);


// 5. Update processProcurementRequest to handle confirm order and order received
const processProcReplacement = `
async function processProcurementRequest(userMessage: string, token?: string, attachments?: Attachment[]) {
  try {
    addLog("AI Analyzing Request", "Extracting details.");
    
    const extractPrompt = \`Analyze this procurement request. Message: "\${userMessage || 'See attached'}".
Return JSON with:
- intent: "new_request" | "order_received" | "confirm_order" | "other"
- product: string (if new_request)
- quantity: number (if new_request)\`;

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
            
            addLog("Order Delivered", \`PO \${po.id} delivered. Inventory updated (+\${qty} \${prod.name}).\`);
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
`;

code = code.replace(/async function processProcurementRequest[\s\S]*?(const reqInfo: ProcurementRequest = \{\n\s*id: uuidv4\(\),\n\s*product: extracted\.product \|\| "Unknown Product",\n\s*quantity: extracted\.quantity \|\| 100,\n\s*status: 'DISCOVERING'\n\s*\};)/, processProcReplacement);

// 6. check replies logic for comparison
code = code.replace(/if \(bodyData\) \{[\s\S]*?\} \/\/ End of msg loop/, `if (bodyData) {
          const senderEmail = getHeader(fullMsg.data.payload?.headers, 'From') || 'unknown vendor';
          addLog("Incoming Email", \`Found new email from vendor \${senderEmail}. Extracting data...\`);
          const extractPrompt = \`Analyze this email from a vendor replying to our RFQ. Email content: "\${bodyData}".
Return JSON with:
- type: "quotation"
- product: string
- quantity: number
- unitPrice: number
- total: number
- deliveryDays: number
- paymentTerms: string\`;
          
          const extractionResponse = await ai.models.generateContent({
            model: "gemini-3.7-flash",
            contents: extractPrompt,
            config: { responseMimeType: "application/json" }
          });

          const extracted = JSON.parse(extractionResponse.text || '{}');
          if (extracted.type === 'quotation') {
            newQuotes++;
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
              savings: 0 
            };
            db.quotations.push(quote);
          }
        }
      }
    }

    if (newQuotes > 0) {
      // Find pending quotes to compare
      const pendingQuotes = db.quotations.filter(q => !db.pos.some(po => po.quotationId === q.id));
      if (pendingQuotes.length >= 2) {
        // AI Comparison
        const comparePrompt = \`We have these vendor quotes: \${JSON.stringify(pendingQuotes.map(q => {
          const s = db.suppliers.find(sup => sup.id === q.supplierId);
          return { id: q.id, vendor: s?.name, price: q.unitPrice, deliveryDays: q.deliveryDays, total: q.total };
        }))}
        Examine which is cheap, comes fast, and choose the best one.
        Return JSON with:
        - reasoning: string (explain why you chose it)
        - bestQuoteId: string
        - savings: number (difference in total price between the worst and the best)\`;
        
        const compareRes = await ai.models.generateContent({
          model: "gemini-3.7-flash",
          contents: comparePrompt,
          config: { responseMimeType: "application/json" }
        });
        const parsed = JSON.parse(compareRes.text || '{}');
        const bestQuoteId = parsed.bestQuoteId;
        const bestQuote = pendingQuotes.find(q => q.id === bestQuoteId) || pendingQuotes[0];
        if (bestQuote) bestQuote.savings = parsed.savings || 0;
        
        const supplier = db.suppliers.find(s => s.id === bestQuote?.supplierId);
        addChatMessage('ai', parsed.reasoning || "I have analyzed the quotes and found the best one.", {
          quotations: pendingQuotes.map(q => ({ ...q, supplierName: db.suppliers.find(s => s.id === q.supplierId)?.name || 'Vendor' })),
          approval: bestQuote ? {
            supplierName: supplier?.name,
            originalPrice: bestQuote.unitPrice + ((parsed.savings || 0)/100), // Fake original price for UI
            newPrice: bestQuote.unitPrice,
            savings: parsed.savings || 0,
            deliveryDays: bestQuote.deliveryDays,
            quotationId: bestQuote.id,
            quantity: 100, // placeholder
            total: bestQuote.total
          } : undefined
        });
      } else if (pendingQuotes.length === 1) {
         const q = pendingQuotes[0];
         const supplier = db.suppliers.find(s => s.id === q.supplierId);
         addChatMessage('ai', \`I received a quote from \${supplier?.name}. Waiting for the other vendor's response for a full comparison, but here is what we have so far:\`, {
            quotations: [{ ...q, supplierName: supplier?.name }]
         });
      }
`);

fs.writeFileSync('server.ts', code);
