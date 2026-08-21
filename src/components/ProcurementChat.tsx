import React, { useState, useEffect, useRef } from "react";
import { Send, Bot, User, CheckCircle2, Factory, TrendingDown, ArrowRight, ShieldCheck, Mail, Calculator, Paperclip, X, FileText } from "lucide-react";
import clsx from "clsx";

interface ApprovalData {
  supplierName: string;
  originalPrice: number;
  newPrice: number;
  savings: number;
  deliveryDays: number;
  quotationId: string;
  quantity: number;
  total: number;
}

interface Attachment {
  name: string;
  mimeType: string;
  data: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'ai' | 'system';
  content: string;
  data?: any;
  attachments?: Attachment[];
}

export function ProcurementChat({ onApprove }: { onApprove: (id: string) => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [approvedQuotes, setApprovedQuotes] = useState<Set<string>>(new Set());
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  const fetchChat = async () => {
    try {
      const res = await fetch('/api/chat');
      const data = await res.json();
      setMessages(data);
    } catch (e) {
      // ignore fetch errors
    }
  };

  useEffect(() => {
    fetchChat();
    const interval = setInterval(fetchChat, 2000); // Poll for updates
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && attachments.length === 0) return;
    
    setLoading(true);
    const msg = input;
    const currentAttachments = [...attachments];
    setInput("");
    setAttachments([]);
    
    // Optimistic update
    setMessages(prev => [...prev, { id: 'temp', role: 'user', content: msg || "Uploaded a file.", attachments: currentAttachments }]);

    try {
      const { getAccessToken } = await import('../lib/auth');
      const token = await getAccessToken();

      await fetch('/api/chat', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ message: msg, attachments: currentAttachments })
      });
      await fetchChat();
    } catch (e) {
      // ignore fetch errors
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const reader = new FileReader();
    
    reader.onload = (event) => {
      const base64Data = event.target?.result as string;
      setAttachments(prev => [...prev, {
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        data: base64Data
      }]);
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleApprove = async (quotationId: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to approve this Purchase Order? This will automatically create a file in your Google Drive."
    );
    if (!confirmed) return;

    try {
      const { getAccessToken } = await import('../lib/auth');
      const token = await getAccessToken();

      await fetch('/api/approve', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ quotationId })
      });
      setApprovedQuotes(new Set(approvedQuotes).add(quotationId));
      onApprove(quotationId);
      await fetchChat();
    } catch (e) {
      // ignore fetch errors
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] bg-white rounded-2xl shadow-sm border border-slate-200">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-white rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div className="bg-blue-100 p-2 rounded-lg text-blue-600">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800 leading-tight">AI Procurement Agent</h2>
            <p className="text-sm text-slate-500">Autonomous Sourcing & Negotiation</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={async () => {
              const confirmed = window.confirm("Are you sure you want to clear the chat history?");
              if (!confirmed) return;
              try {
                setLoading(true);
                await fetch('/api/chat/clear', { method: 'POST' });
                await fetchChat();
              } catch (e) {
                // ignore fetch errors
              } finally {
                setLoading(false);
              }
            }}
            className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors shadow-sm"
          >
            <X className="w-4 h-4 text-slate-400" />
            Clear Chat
          </button>
          <button 
            onClick={async () => {
              try {
                setLoading(true);
                const { getAccessToken } = await import('../lib/auth');
                const token = await getAccessToken();
                await fetch('/api/check-replies', { 
                  method: 'POST',
                  headers: token ? { 'Authorization': `Bearer ${token}` } : {}
                });
                await fetchChat();
              } catch (e) {
                // ignore fetch errors
              } finally {
                setLoading(false);
              }
            }}
            className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors shadow-sm"
          >
            <Mail className="w-4 h-4 text-blue-600" />
            Check Vendor Replies
          </button>
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
            <span className="text-sm font-medium text-slate-600">Agent Online</span>
          </div>
        </div>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50"
      >
        {messages.map((msg, idx) => {
          if (msg.role === 'system') {
            return (
              <div key={msg.id} className="flex justify-center my-4">
                <div className="bg-slate-100 border border-slate-200 text-slate-600 px-4 py-2 rounded-full text-xs font-medium flex items-center gap-2 shadow-sm">
                  <ShieldCheck className="w-4 h-4 text-slate-400" />
                  {msg.content}
                </div>
              </div>
            );
          }
          
          const isAi = msg.role === 'ai';
          return (
            <div key={msg.id || idx} className={clsx("flex max-w-3xl", isAi ? "self-start" : "ml-auto self-end")}>
              {isAi && (
                <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white shrink-0 mt-1 mr-3 shadow-md">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              
              <div className="flex flex-col gap-2">
                <div className={clsx(
                  "px-5 py-3.5 rounded-2xl shadow-sm text-[15px] leading-relaxed",
                  isAi ? "bg-white border border-slate-200 text-slate-700 rounded-tl-sm" : "bg-blue-600 text-white rounded-tr-sm"
                )}>
                  {msg.content && msg.content.split('\n').map((line, i) => (
                    <p key={i} className={i !== 0 ? "mt-2" : ""}>{line}</p>
                  ))}
                  
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="mt-3 flex flex-col gap-2">
                      {msg.attachments.map((att, i) => (
                        <div key={i} className={clsx("flex items-center gap-2 p-2 rounded-lg text-sm", isAi ? "bg-slate-50 border border-slate-200" : "bg-blue-700/50 text-blue-50")}>
                           <FileText className="w-4 h-4 shrink-0" />
                           <span className="truncate font-medium">{att.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Rich Data Cards below AI messages */}
                {msg.data?.quotations && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2">
                    {msg.data.quotations.map((q: any) => (
                      <div key={q.id} className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm hover:border-blue-300 transition-colors">
                        <div className="font-bold text-slate-800 text-sm mb-2 line-clamp-1">{q.supplierName}</div>
                        <div className="text-xl font-black text-blue-600">₹{q.unitPrice.toFixed(2)}<span className="text-xs font-medium text-slate-400">/unit</span></div>
                        <div className="mt-3 space-y-1.5">
                          <div className="flex justify-between text-xs text-slate-600">
                            <span>Delivery</span>
                            <span className="font-medium">{q.deliveryDays} days</span>
                          </div>
                          <div className="flex justify-between text-xs text-slate-600">
                            <span>Terms</span>
                            <span className="font-medium">{q.paymentTerms}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {msg.data?.approval && (
                  <div className="mt-3 bg-white border-2 border-emerald-100 rounded-xl overflow-hidden shadow-md">
                    <div className="bg-emerald-50 px-5 py-3 border-b border-emerald-100 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-emerald-800 font-bold">
                        <TrendingDown className="w-5 h-5" />
                        Negotiation Summary
                      </div>
                      <div className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide">
                        Recommended
                      </div>
                    </div>
                    <div className="p-5">
                      <div className="flex items-center justify-between mb-4">
                        <div className="text-slate-800 font-semibold">{msg.data.approval.supplierName}</div>
                        <div className="text-slate-500 text-sm">{msg.data.approval.quantity} units</div>
                      </div>
                      <div className="flex items-center justify-between bg-slate-50 p-4 rounded-lg mb-6 border border-slate-100">
                        <div className="text-center">
                          <div className="text-xs text-slate-500 uppercase font-semibold tracking-wider mb-1">Original</div>
                          <div className="text-lg font-medium text-slate-400 line-through">₹{msg.data.approval.originalPrice.toFixed(2)}</div>
                        </div>
                        <ArrowRight className="w-5 h-5 text-slate-300" />
                        <div className="text-center">
                          <div className="text-xs text-emerald-600 uppercase font-bold tracking-wider mb-1">Negotiated</div>
                          <div className="text-2xl font-black text-emerald-600">₹{msg.data.approval.newPrice.toFixed(2)}</div>
                        </div>
                        <ArrowRight className="w-5 h-5 text-slate-300" />
                        <div className="text-center">
                          <div className="text-xs text-blue-600 uppercase font-bold tracking-wider mb-1">Savings</div>
                          <div className="text-xl font-bold text-blue-600">₹{msg.data.approval.savings.toLocaleString()}</div>
                        </div>
                      </div>
                      
                      <div className="flex gap-3">
                        <button 
                          onClick={() => handleApprove(msg.data.approval.quotationId)}
                          disabled={approvedQuotes.has(msg.data.approval.quotationId)}
                          className={clsx(
                            "flex-1 py-3 px-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm",
                            approvedQuotes.has(msg.data.approval.quotationId) 
                              ? "bg-emerald-100 text-emerald-600 cursor-not-allowed"
                              : "bg-emerald-600 hover:bg-emerald-700 text-white hover:shadow-md active:scale-[0.98]"
                          )}
                        >
                          {approvedQuotes.has(msg.data.approval.quotationId) ? (
                            <><CheckCircle2 className="w-5 h-5" /> Approved</>
                          ) : (
                            <><CheckCircle2 className="w-5 h-5" /> Approve PO Generation</>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              {!isAi && (
                <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 shrink-0 mt-1 ml-3 shadow-sm border border-slate-300">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}
        {loading && (
          <div className="flex max-w-3xl self-start">
             <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white shrink-0 mr-3 shadow-md">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-white border border-slate-200 px-5 py-4 rounded-2xl rounded-tl-sm flex items-center gap-2 shadow-sm">
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
              </div>
          </div>
        )}
      </div>
      
      <div className="p-4 bg-white border-t border-slate-100 rounded-b-2xl">
        {attachments.length > 0 && (
          <div className="flex gap-2 mb-3 flex-wrap">
            {attachments.map((att, i) => (
              <div key={i} className="flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg text-sm font-medium border border-blue-100">
                <FileText className="w-4 h-4" />
                <span className="truncate max-w-[150px]">{att.name}</span>
                <button type="button" onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))} className="text-blue-400 hover:text-blue-600 ml-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={sendMessage} className="relative flex items-center">
          <input type="file" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute left-2 p-2.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors z-10"
          >
            <Paperclip className="w-5 h-5" />
          </button>
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. 'I need 500 units of industrial-grade copper wire' or upload a quotation..."
            className="w-full bg-slate-100 border-none rounded-xl py-4 pl-12 pr-14 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
          />
          <button 
            type="submit"
            disabled={(!input.trim() && attachments.length === 0) || loading}
            className="absolute right-2 p-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white rounded-lg transition-colors shadow-sm active:scale-95"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
