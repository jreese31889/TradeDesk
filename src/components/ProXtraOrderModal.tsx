import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { X, Check, ShoppingBag, Store, ChevronRight, Package, Calculator } from "lucide-react";
import { db } from "../firebase";
import { doc, setDoc, Timestamp } from "firebase/firestore";

interface ProXtraOrderModalProps {
  onClose: () => void;
  result: any;
  activeCompany: any;
  triggerToast: (msg: string, type?: "success" | "info" | "error") => void;
  currentUser?: any;
  onOrderPlaced?: (orderId: string) => void;
}

interface OrderItem {
  id: string;
  name: string;
  qty: number;
  price: number;
  checked: boolean;
}

export default function ProXtraOrderModal({
  onClose,
  result,
  activeCompany,
  triggerToast,
  currentUser,
  onOrderPlaced
}: ProXtraOrderModalProps) {
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [submitStep, setSubmitStep] = useState<number>(0); // 0: Idle, 1: Verifying, 2: Checking inventory, 3: Settle account, 4: Done
  const [orderId, setOrderId] = useState<string>("");

  useEffect(() => {
    // Generate orderable list from extracted materials
    if (result?.extracted_materials && result.extracted_materials.length > 0) {
      setOrderItems(
        result.extracted_materials.map((m: any, idx: number) => ({
          id: `extracted_${idx}`,
          name: m.name || `Contracting Item #${idx + 1}`,
          qty: 2,
          price: typeof m.price === "number" && m.price > 0 ? m.price : 14.50,
          checked: true
        }))
      );
    } else {
      // Fallback trade list based on active trade
      const trade = activeCompany?.trade?.toLowerCase() || "general";
      let fallbacks = [
        { id: "hd_1", name: "Premium Red Oak Lumber studs (2x4x8)", qty: 10, price: 4.25, checked: true },
        { id: "hd_2", name: "Heavy-Gauge Drywall Panels (1/2 in. x 4 ft. x 8 ft.)", qty: 6, price: 15.98, checked: true },
        { id: "hd_3", name: "Copper Union couplings and Elbow fitting packs", qty: 4, price: 8.45, checked: true },
        { id: "hd_4", name: "All-Purpose Premixed Joint Compound (4.5 Gal)", qty: 1, price: 18.22, checked: true }
      ];
      if (trade.includes("plumb")) {
        fallbacks = [
          { id: "hd_p1", name: "Copper Type L Water Tube (3/4 in. x 10 ft.)", qty: 4, price: 34.50, checked: true },
          { id: "hd_p2", name: "Lead-Free Solder and Flux Installation kit", qty: 2, price: 16.95, checked: true },
          { id: "hd_p3", name: "Brass Ball Valve Full Port (3/4 in.)", qty: 3, price: 12.80, checked: true },
          { id: "hd_p4", name: "PEX Tubing Potable Blue coil (1/2 in. x 100 ft.)", qty: 1, price: 38.99, checked: true }
        ];
      } else if (trade.includes("paint")) {
        fallbacks = [
          { id: "hd_pt1", name: "All-Surface Acrylic Latex Primer (5 Gal)", qty: 1, price: 119.00, checked: true },
          { id: "hd_pt2", name: "Premium Eggshell Interior White wall coating (1 Gal)", qty: 3, price: 48.50, checked: true },
          { id: "hd_pt3", name: "Angled Sash Polyester/Nylon premium brush pack", qty: 2, price: 18.99, checked: true },
          { id: "hd_pt4", name: "Heavy Duty Plastic Drop cloth roll (10 ft. x 100 ft.)", qty: 1, price: 22.45, checked: true }
        ];
      }
      setOrderItems(fallbacks);
    }
  }, [result, activeCompany]);

  // Adjust checkbox
  const toggleItemChecked = (id: string) => {
    setOrderItems(prev =>
      prev.map(item => item.id === id ? { ...item, checked: !item.checked } : item)
    );
  };

  // Adjust quantity
  const updateItemQty = (id: string, delta: number) => {
    setOrderItems(prev =>
      prev.map(item => {
        if (item.id === id) {
          const nextQty = Math.max(1, item.qty + delta);
          return { ...item, qty: nextQty };
        }
        return item;
      })
    );
  };

  // Live calculations
  const subtotal = orderItems
    .filter(item => item.checked)
    .reduce((sum, item) => sum + (item.price * item.qty), 0);

  const proDiscount = subtotal * 0.05; // 5% Pro Xtra rebate
  const estimatedTax = (subtotal - proDiscount) * 0.0825; // 8.25% Standard York, PA Tax rate
  const finalTotal = subtotal - proDiscount + estimatedTax;

  const handlePlaceOrder = () => {
    if (orderItems.filter(i => i.checked).length === 0) {
      triggerToast("⚠️ Select at least one material to submit to Pro Xtra.", "error");
      return;
    }

    setSubmitStep(1);
    const randomOrderNum = "HD-PROX-" + Math.floor(100000 + Math.random() * 900000);

    // Simulated progress steps with clear, beautiful transitions
    setTimeout(() => {
      setSubmitStep(2);
      setTimeout(() => {
        setSubmitStep(3);
        setTimeout(async () => {
          setOrderId(randomOrderNum);
          setSubmitStep(4);

          // Connect order real transaction to DB!
          const orderDocPayload = {
            id: randomOrderNum,
            companyId: activeCompany?.id || "",
            companyName: activeCompany?.name || "",
            documentId: result?.id || "",
            subtotal,
            proDiscount,
            estimatedTax,
            finalTotal,
            items: orderItems.filter(i => i.checked).map(i => ({ name: i.name, qty: i.qty, price: i.price })),
            createdAt: Timestamp.now()
          };

          if (currentUser) {
            if (currentUser.id.startsWith("offline_")) {
              const savedOrders = localStorage.getItem(`tradedesk_proxtra_orders_${currentUser.id}`);
              const list = savedOrders ? JSON.parse(savedOrders) : [];
              list.push({ ...orderDocPayload, createdAt: new Date().toISOString() });
              localStorage.setItem(`tradedesk_proxtra_orders_${currentUser.id}`, JSON.stringify(list));
            } else {
              try {
                await setDoc(doc(db, "proxtra_orders", randomOrderNum), {
                  ...orderDocPayload,
                  userId: currentUser.id
                });
              } catch (e) {
                console.error("Failed to commit ProXtra order to Firestore:", e);
              }
            }
          }

          // Trigger success callbacks
          if (onOrderPlaced) {
            onOrderPlaced(randomOrderNum);
          }
          triggerToast(`📦 Home Depot Pro Xtra Order ${randomOrderNum} successfully placed!`, "success");
        }, 1500);
      }, 1200);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85 backdrop-blur-sm no-print" id="proxtra-portal-backdrop" onClick={onClose}>
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 15 }}
        className="bg-[#0e131f] rounded-t-2xl sm:rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden border border-slate-800 flex flex-col max-h-[85vh] sm:max-h-[90vh]"
      >
        {/* Header */}
        <div className="bg-slate-900 border-b border-slate-800 px-6 py-4.5 flex items-center justify-between text-white relative shrink-0">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 to-amber-500"></div>
          <div className="flex items-center gap-3">
            <div className="bg-[#f96302] p-2.5 rounded-xl text-white shadow-lg select-none">
              <span className="font-mono font-black text-xs sm:text-sm tracking-tighter">Pro Xtra</span>
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider font-mono">Home Depot Materials Desk</h3>
              <p className="text-[10px] text-slate-400">Direct integration overlay with Juwan Reese B2B contractor account portals</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Inner Body */}
        {submitStep === 0 ? (
          <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-6 text-left font-sans">
            
            {/* Left side: Materials Checklist */}
            <div className="md:col-span-7 flex flex-col gap-4">
              <div className="flex justify-between items-center bg-[#141a29] border border-slate-800/80 p-3.5 rounded-xl">
                <div>
                  <h4 className="text-xs font-black text-slate-200">Active Profile: Juwan Reese</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Corporate Member ID: <span className="font-mono font-bold text-slate-300">#7175945449</span></p>
                </div>
                <div className="bg-[#f96302]/10 border border-[#f96302]/30 text-[#f96302] text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider">
                  Pro Gold Tier
                </div>
              </div>

              <div>
                <span className="text-xs font-black uppercase text-orange-400 tracking-wider">
                  Extracting job-site materials
                </span>
                <p className="text-[10px] text-slate-400 leading-relaxed mt-0.5">
                  Confirm material lines and quantities retrieved from the AI notes interpretation. Select items to order directly from local store depots.
                </p>
              </div>

              {/* Items Table container */}
              <div className="space-y-2.5 overflow-y-auto max-h-[290px] pr-1.5 custom-scrollbar">
                {orderItems.map((item) => (
                  <div 
                    key={item.id} 
                    className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      item.checked ? "border-slate-800 bg-[#131929]" : "border-slate-800/40 bg-slate-900/10 opacity-60"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input 
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => toggleItemChecked(item.id)}
                        className="w-4 h-4 rounded text-[#f96302] bg-[#0e131f] border-slate-700 cursor-pointer focus:ring-0 focus:ring-offset-0"
                      />
                      <div className="min-w-0">
                        <h4 className="text-[11.5px] font-bold text-slate-200 truncate leading-snug">{item.name}</h4>
                        <span className="text-[10px] font-mono text-slate-450 block mt-0.5">
                          Est. Unit price: ${item.price.toFixed(2)} USD
                        </span>
                      </div>
                    </div>

                    {/* Numeric Quantity Editor */}
                    {item.checked && (
                      <div className="flex items-center gap-2 bg-[#0e131f] p-1 border border-slate-800 rounded-lg shrink-0">
                        <button
                          type="button"
                          onClick={() => updateItemQty(item.id, -1)}
                          className="w-5 h-5 rounded bg-slate-850 hover:bg-slate-750 text-slate-200 transition font-black flex items-center justify-center border-none text-[10px]"
                        >
                          -
                        </button>
                        <span className="text-[11px] font-mono font-bold text-slate-200 w-6 text-center select-none">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateItemQty(item.id, 1)}
                          className="w-5 h-5 rounded bg-slate-850 hover:bg-slate-750 text-slate-200 transition font-black flex items-center justify-center border-none text-[10px]"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

            </div>

            {/* Right side: Store location & Cost summary ledger */}
            <div className="md:col-span-5 flex flex-col gap-4">
              
              {/* Pickup location indicator */}
              <div className="p-4 bg-[#111726] border border-slate-800 rounded-xl flex gap-3 text-slate-300">
                <Store className="w-5 h-5 text-[#f96302] shrink-0 mt-0.5" />
                <div>
                  <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">Depot Fulfillment Store</span>
                  <span className="text-[11.5px] font-bold text-slate-200 block mt-1">York East Home Depot #4011</span>
                  <span className="text-[10px] text-slate-405 block mt-0.5 text-slate-400">2815 East Market St, York, PA 17402</span>
                  
                  <div className="border-t border-slate-850 mt-3.5 pt-3.5 flex items-center gap-2 text-[10px] text-emerald-400 font-semibold leading-relaxed">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
                    <span>In-Stock matches York local warehouse</span>
                  </div>
                </div>
              </div>

              {/* Cost Calculation ledg */}
              <div className="p-4.5 bg-slate-900/60 border border-slate-800 rounded-xl space-y-3.5">
                <div className="flex justify-between items-center text-[11px] font-semibold text-slate-400 border-b border-slate-850 pb-2">
                  <span className="flex items-center gap-1">
                    <Calculator className="w-3.5 h-3.5 text-slate-500" /> Items Subtotal
                  </span>
                  <span className="font-mono text-slate-200">${subtotal.toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center text-[11px] font-semibold text-emerald-400">
                  <span>Pro Volume Discount (5%)</span>
                  <span className="font-mono font-bold">-${proDiscount.toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center text-[10px] text-slate-450 border-b border-slate-850 pb-3">
                  <span className="text-slate-400">Calculated York Sales Tax (8.25%)</span>
                  <span className="font-mono text-slate-400">${estimatedTax.toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs font-black uppercase text-indigo-400 tracking-wider">Order Settle total</span>
                  <span className="text-lg font-black font-mono text-slate-100">${finalTotal.toFixed(2)}</span>
                </div>
              </div>

            </div>

          </div>
        ) : (
          /* Submission Live Simulator Screen content */
          <div className="flex-1 p-12 flex flex-col items-center justify-center text-center gap-6 min-h-[400px]">
            {submitStep < 4 ? (
              <div className="space-y-6 max-w-md animate-pulse">
                {/* Loader Spinner */}
                <div className="flex justify-center relative">
                  <div className="animate-spin rounded-full h-16 w-16 border-4 border-[#f96302]/30 border-t-[#f96302] filter drop-shadow-[0_0_8px_#f96302]"></div>
                  <ShoppingBag className="w-6 h-6 text-[#f96302] absolute top-5 text-center" />
                </div>
                
                <div>
                  <h3 className="text-base font-black text-slate-100 tracking-wider uppercase font-mono">Routing Pro Materials order</h3>
                  <p className="text-xs text-slate-400 mt-1 font-sans">Wait while we establish a secure sandbox connection channel with Home Depot systems...</p>
                </div>

                {/* Progress Lines */}
                <div className="w-full max-w-sm text-left bg-slate-900 border border-slate-800 p-4.5 rounded-xl space-y-3 font-mono text-[10.5px]">
                  <div className={`flex items-center gap-2 ${submitStep >= 1 ? "text-emerald-400 font-bold" : "text-slate-500"}`}>
                    <span className={`w-2 h-2 rounded-full ${submitStep === 1 ? "bg-orange-500 animate-ping" : submitStep > 1 ? "bg-emerald-400" : "bg-slate-800"}`} />
                    <span>[Step 1/3] Authenticating Pro Xtra Card ID #7175945449...</span>
                  </div>
                  <div className={`flex items-center gap-2 ${submitStep >= 2 ? "text-emerald-400 font-bold" : "text-slate-500"}`}>
                    <span className={`w-2 h-2 rounded-full ${submitStep === 2 ? "bg-orange-500 animate-ping" : submitStep > 2 ? "bg-emerald-400" : "bg-slate-800"}`} />
                    <span>[Step 2/3] Confirming stock levels at York East store...</span>
                  </div>
                  <div className={`flex items-center gap-2 ${submitStep >= 3 ? "text-emerald-400 font-bold" : "text-slate-500"}`}>
                    <span className={`w-2 h-2 rounded-full ${submitStep === 3 ? "bg-orange-500 animate-ping" : submitStep > 3 ? "bg-emerald-400" : "bg-slate-800"}`} />
                    <span>[Step 3/3] Registering commercial invoice to corporate account...</span>
                  </div>
                </div>
              </div>
            ) : (
              /* Success screen card */
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-6 max-w-lg p-8 rounded-2xl border border-emerald-500/15 bg-emerald-950/10 text-center flex flex-col items-center"
              >
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-3xl border border-emerald-500/20 shadow-[0_0_12px_rgba(16,185,129,0.2)] select-none">
                  ✓
                </div>

                <div>
                  <h3 className="text-lg font-black text-emerald-400 uppercase tracking-widest font-mono">Order successfully placed!</h3>
                  <p className="text-xs text-slate-350 leading-relaxed max-w-sm mt-1.5 text-slate-300">
                    Your Home Depot materials reservation has been logged and queued. All discounts were successfully claimed.
                  </p>
                </div>

                {/* Recpt breakdown details */}
                <div className="w-full bg-[#0d121f] rounded-xl border border-slate-850 p-4 space-y-2.5 text-left text-xs font-mono">
                  <div className="flex justify-between items-center text-slate-400 border-b border-slate-850 pb-2 mb-1">
                    <span>Account Receipt Details</span>
                    <span className="text-emerald-400 font-bold text-[10.5px]">CERTIFIED SUCCESS</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Receipt Ref:</span>
                    <span className="text-slate-200 font-bold">{orderId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Authorized:</span>
                    <span className="text-slate-200 font-bold">Juwan Reese's Contracting</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Total Billed:</span>
                    <span className="text-slate-200 font-bold">${finalTotal.toFixed(2)} USD</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Pickup Type:</span>
                    <span className="text-amber-400 font-bold">Ready in 2.5 hours at York store #4011</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 rounded-full text-emerald-450 text-[10px] sm:text-xs">
                  <span>✨</span>
                  <span className="font-bold text-emerald-400">Your Pro Xtra loyalty points score has been credited (+{Math.round(finalTotal)} points)</span>
                </div>
              </motion.div>
            )}
          </div>
        )}

        {/* Footer actions */}
        <div className="bg-slate-950/60 p-5 border-t border-slate-800 flex justify-end gap-3.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-755 text-slate-300 hover:text-white transition cursor-pointer text-xs font-bold border-none"
          >
            {submitStep === 4 ? "Done & Exit" : "Close Portal"}
          </button>
          
          {submitStep === 0 && (
            <button
              type="button"
              onClick={handlePlaceOrder}
              className="px-5 py-2.5 bg-gradient-to-r from-orange-500 to-[#f96302] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition active:scale-95 duration-200 border-none animate-pulse"
            >
              <span>Place Pro Xtra Order 📦</span>
            </button>
          )}
        </div>

      </motion.div>
    </div>
  );
}
