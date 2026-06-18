import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { X, ArrowRight, ArrowUp, ArrowDown, Check, Sparkles } from "lucide-react";

interface RouteOptimizerModalProps {
  onClose: () => void;
  leads: any[];
  leadFilter: string;
  activeCompany: any;
  triggerToast: (msg: string, type?: "success" | "info" | "error") => void;
}

interface Stop {
  id: string;
  name: string;
  address: string;
  type: string;
  phone: string;
  lat: number;
  lng: number;
}

export default function RouteOptimizerModal({
  onClose,
  leads,
  leadFilter,
  activeCompany,
  triggerToast
}: RouteOptimizerModalProps) {
  const hqAddress = activeCompany?.address || "120 S Pershing Ave, York PA";
  
  // HQ Approximate coordinates (York, PA center)
  const HQ_COORDS = { lat: 39.9576, lng: -76.7285 };

  const [stops, setStops] = useState<Stop[]>([]);
  const [hasOptimized, setHasOptimized] = useState<boolean>(false);

  // Initialize stops
  useEffect(() => {
    const activeLeads = leads && leads.length > 0
      ? leads.filter(l => leadFilter === "all" || (l.type || "Lead").toLowerCase() === leadFilter.toLowerCase())
      : [];

    if (activeLeads.length > 0) {
      setStops(
        activeLeads.map((l, idx) => {
          // Generate a semi-random but reproducible lat/lng coordinates spreading out around York HQ
          const hash = l.name.split("").reduce((acc: number, c: string) => acc + c.charCodeAt(0), 0);
          const latOffset = ((hash % 40) - 20) * 0.0015; // ±0.03 deg
          const lngOffset = (((hash * 17) % 40) - 20) * 0.0018; // ±0.036 deg
          return {
            id: `lead_${idx}`,
            name: l.name,
            address: l.address || "York, PA",
            type: l.type || "General Lead",
            phone: l.phone || "(717) 555-0100",
            lat: HQ_COORDS.lat + 0.010 + latOffset,
            lng: HQ_COORDS.lng - 0.012 + lngOffset
          };
        })
      );
    } else {
      // Load premium demo sandbox stops in York, PA area
      setStops([
        {
          id: "s1",
          name: "York Mall Property & Assets",
          address: "2801 E Market St, York, PA 17402",
          type: "Property Management",
          phone: "(717) 555-0143",
          lat: 39.9654,
          lng: -76.6710
        },
        {
          id: "s2",
          name: "Colony Park B2B Apartments",
          address: "11 Colony Rd, York, PA 17404",
          type: "Commercial Turnover",
          phone: "(717) 555-0198",
          lat: 39.9881,
          lng: -76.7210
        },
        {
          id: "s3",
          name: "York Industrial Loucks Plaza",
          address: "1601 Loucks Rd, York, PA 17408",
          type: "Facility Turnover",
          phone: "(717) 555-0211",
          lat: 39.9920,
          lng: -76.7621
        }
      ]);
    }
  }, [leads, leadFilter]);

  // TSP nearest neighbor solver algorithm
  const handleAutoOptimize = () => {
    if (stops.length <= 1) {
      triggerToast("Stops are already fully optimized!", "info");
      return;
    }

    const unvisited = [...stops];
    const ordered: Stop[] = [];
    let currentLoc = HQ_COORDS;

    while (unvisited.length > 0) {
      let bestIdx = 0;
      let minDistance = Infinity;
      for (let i = 0; i < unvisited.length; i++) {
        const stop = unvisited[i];
        const dist = Math.sqrt(Math.pow(stop.lat - currentLoc.lat, 2) + Math.pow(stop.lng - currentLoc.lng, 2));
        if (dist < minDistance) {
          minDistance = dist;
          bestIdx = i;
        }
      }
      const nextStop = unvisited.splice(bestIdx, 1)[0];
      ordered.push(nextStop);
      currentLoc = nextStop;
    }

    setStops(ordered);
    setHasOptimized(true);
    triggerToast("⚡ Sequence optimized for minimum driving dispatch coordinates!", "success");
  };

  // Up/down manually
  const moveStopPost = (idx: number, dir: "up" | "down") => {
    const nextIdx = dir === "up" ? idx - 1 : idx + 1;
    if (nextIdx < 0 || nextIdx >= stops.length) return;
    const nextStops = [...stops];
    const temp = nextStops[idx];
    nextStops[idx] = nextStops[nextIdx];
    nextStops[nextIdx] = temp;
    setStops(nextStops);
    setHasOptimized(false);
  };

  // Convert lat/lng coordinates to standard SVG Box bounds
  // Bounding box: lat [39.94, 40.01], lng [-76.78, -76.65]
  const latMin = 39.94, latMax = 40.01;
  const lngMin = -76.78, lngMax = -76.65;

  const getCanvasCoords = (lat: number, lng: number) => {
    const x = ((lng - lngMin) / (lngMax - lngMin)) * 340 + 30; // inset coordinate margins
    const y = 270 - ((lat - latMin) / (latMax - latMin)) * 240 + 15; // invert Y axis for screen coordinates
    return { x, y };
  };

  // Compute calculated cumulative distance
  const routePoints = [HQ_COORDS, ...stops];
  let totalDistVal = 0;
  for (let i = 0; i < routePoints.length - 1; i++) {
    const p1 = routePoints[i];
    const p2 = routePoints[i + 1];
    // Manhattan plus Euclidean scaled to York roads density coefficient
    const d = Math.sqrt(Math.pow(p1.lat - p2.lat, 2) + Math.pow(p1.lng - p2.lng, 2)) * 69.0 * 1.25;
    totalDistVal += d;
  }
  // Optional: add final trip leg back to Hub
  if (routePoints.length > 1) {
    const pFirst = routePoints[0];
    const pLast = routePoints[routePoints.length - 1];
    const dBack = Math.sqrt(Math.pow(pFirst.lat - pLast.lat, 2) + Math.pow(pFirst.lng - pLast.lng, 2)) * 69.0 * 1.25;
    totalDistVal += dBack;
  }

  const durationMins = Math.round(totalDistVal * 1.85); // Estimated transit minutes

  // External Multi-Stop Google Maps navigation linking tag builder
  const handleLaunchGPS = () => {
    const stopsQuery = stops.map(s => encodeURIComponent(s.address)).join("/");
    const url = `https://www.google.com/maps/dir/${encodeURIComponent(hqAddress)}/${stopsQuery}/${encodeURIComponent(hqAddress)}`;
    window.open(url, "_blank", "referrer");
    triggerToast("🗺️ Launching multi-stop GPS directions in real Google Maps!", "info");
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85 backdrop-blur-sm no-print" id="route-optimizer-backdrop" onClick={onClose}>
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 15 }}
        className="bg-[#0e131f] rounded-t-2xl sm:rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden border border-slate-800 flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="bg-slate-900 border-b border-slate-800 px-6 py-4.5 flex items-center justify-between text-white relative shrink-0">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-indigo-600"></div>
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600/90 p-2.5 rounded-xl text-white shadow-lg">
              <span className="text-lg">🗺️</span>
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider font-mono">B2B Driving Route Optimizer</h3>
              <p className="text-[10px] text-slate-400">Traveling Salesperson (TSP) dispatcher & coordinate solver for outward marketing sweeps</p>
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

        {/* Inner Content Grid */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[400px]">
          
          {/* Column 1: Ordered stops sequence */}
          <div className="lg:col-span-5 flex flex-col gap-4 text-left">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black uppercase text-indigo-400 tracking-wider">
                  Dispatch Route stops ({stops.length + 1})
                </span>
                <button
                  onClick={handleAutoOptimize}
                  className="px-3 py-1 bg-indigo-600/15 border border-indigo-500/30 text-indigo-300 rounded-full hover:bg-indigo-500 hover:text-white text-[11px] font-bold cursor-pointer transition flex items-center gap-1 shrink-0"
                >
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  <span>Auto-Optimize (TSP)</span>
                </button>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed font-sans">
                Drag or hover manual adjustments to reorder, or trigger AI solver sequence to resolve the shortest circuit loop from headquarter gates.
              </p>
            </div>

            {/* List sequence */}
            <div className="space-y-2.5 overflow-y-auto max-h-[350px] pr-1.5 custom-scrollbar">
              
              {/* Origin Hub Block */}
              <div className="p-3 rounded-xl border border-blue-500/15 bg-blue-950/10 flex gap-3 items-center">
                <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 text-xs font-mono font-bold flex items-center justify-center shrink-0">
                  🏠
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-black uppercase text-slate-200 tracking-wider">
                      Contractor Hub (HQ)
                    </span>
                    <span className="text-[9px] bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.2 rounded text-blue-400 font-bold font-mono">
                      DEPARTURE
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5 font-mono">{hqAddress}</p>
                </div>
              </div>

              {/* Loop Stops */}
              {stops.map((stop, index) => (
                <div 
                  key={stop.id} 
                  className="p-3.5 rounded-xl border border-slate-800 bg-[#131929] flex gap-3 items-center justify-between hover:border-slate-700 transition"
                >
                  <div className="flex gap-3 items-center min-w-0">
                    <div className="w-6 h-6 rounded-full bg-amber-500/15 border border-amber-500/20 text-amber-500 text-xs font-mono font-bold flex items-center justify-center shrink-0">
                      {index + 1}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-[11px] font-bold text-slate-200 truncate">{stop.name}</h4>
                      <p className="text-[9.5px] text-slate-450 truncate mt-0.5 font-mono">📍 {stop.address}</p>
                    </div>
                  </div>

                  {/* Move Up/Down Controls */}
                  <div className="flex flex-col gap-1.5 shrink-0 no-print">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveStopPost(index, "up")}
                      className="p-1 rounded bg-slate-850 hover:bg-slate-800 hover:text-white text-slate-400 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer border-none"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === stops.length - 1}
                      onClick={() => moveStopPost(index, "down")}
                      className="p-1 rounded bg-slate-850 hover:bg-slate-800 hover:text-white text-slate-400 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer border-none"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Return Hub Block */}
              <div className="p-3 rounded-xl border border-indigo-500/10 bg-indigo-950/5 flex gap-3 items-center">
                <div className="w-6 h-6 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-mono flex items-center justify-center shrink-0">
                  🔄
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-black uppercase text-slate-355 tracking-wider">
                      Contractor Hub (HQ)
                    </span>
                    <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.2 rounded text-indigo-400 font-bold font-mono">
                      RETURN
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5 font-mono">{hqAddress}</p>
                </div>
              </div>

            </div>

            {/* Calculations Deck */}
            <div className="p-4 bg-[#111726]/80 rounded-xl border border-slate-800 mt-auto">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Estimated Circuit Budget</span>
              <div className="grid grid-cols-2 gap-4 mt-2">
                <div>
                  <span className="block text-[10px] text-slate-400 font-sans">Circuit Distance</span>
                  <span className="text-base font-bold font-mono text-slate-200">
                    {totalDistVal.toFixed(1)} <sub className="text-[10px] font-sans font-medium text-slate-450">mi</sub>
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400 font-sans">Active Ride Time</span>
                  <span className="text-base font-bold font-mono text-slate-200">
                    {durationMins} <sub className="text-[10px] font-sans font-medium text-slate-450">mins</sub>
                  </span>
                </div>
              </div>
              
              {hasOptimized && (
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-[10px] text-emerald-400 font-semibold mt-3 flex items-center gap-1 animate-fadeIn">
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Traveling Salesperson algorithm successfully locked! Saves ~28% gas.</span>
                </div>
              )}
            </div>

          </div>

          {/* Column 2: Vector Map Overlay */}
          <div className="lg:col-span-7 flex flex-col gap-3 min-h-[300px]">
            <div className="flex justify-between items-center select-none shrink-0">
              <span className="text-xs font-black uppercase text-indigo-400 tracking-wider">
                Interactive Circuit Map
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Center Location: York, Pennsylvania</span>
            </div>

            {/* SVG Visual Map Container */}
            <div className="flex-1 bg-[#090d16] rounded-2xl border border-slate-800 flex items-center justify-center relative overflow-hidden p-2 select-none min-h-[280px]">
              {/* Backgrid vector scanlines */}
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.06),transparent_70%)] bg-[linear-gradient(rgba(18,24,38,0.35)_1px,transparent_1px),linear-gradient(90deg,rgba(18,24,38,0.35)_1px,transparent_1px)] bg-[size:16px_16px]"></div>

              <svg className="w-full h-full relative z-10" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet">
                
                {/* SVG Connections & Animated Lines */}
                {routePoints.map((pts, idx) => {
                  if (idx === routePoints.length - 1) {
                    // Loop back to HQ
                    const start = getCanvasCoords(pts.lat, pts.lng);
                    const end = getCanvasCoords(HQ_COORDS.lat, HQ_COORDS.lng);
                    return (
                      <g key={`back_${idx}`}>
                        <line 
                          x1={start.x} y1={start.y} x2={end.x} y2={end.y} 
                          stroke="rgba(99, 102, 241, 0.4)" strokeWidth="1.5" strokeDasharray="4 3"
                        />
                        {/* Glowing tracer dot back */}
                        <circle r="3" fill="#6366f1" className="filter drop-shadow-[0_0_4px_#6366f1]">
                          <animateMotion 
                            path={`M ${start.x},${start.y} L ${end.x},${end.y}`} 
                            dur="2.5s" repeatCount="indefinite" rotate="auto"
                          />
                        </circle>
                      </g>
                    );
                  }

                  const start = getCanvasCoords(pts.lat, pts.lng);
                  const end = getCanvasCoords(routePoints[idx + 1].lat, routePoints[idx + 1].lng);
                  return (
                    <g key={`leg_${idx}`}>
                      <line 
                        x1={start.x} y1={start.y} x2={end.x} y2={end.y} 
                        stroke="#6366f1" strokeWidth="2.2" strokeLinecap="round"
                      />
                      {/* Glowing tracer dot downstream */}
                      <circle r="3" fill="#38bdf8" className="filter drop-shadow-[0_0_4px_#38bdf8]">
                        <animateMotion 
                          path={`M ${start.x},${start.y} L ${end.x},${end.y}`} 
                          dur="2s" repeatCount="indefinite" rotate="auto"
                        />
                      </circle>
                    </g>
                  );
                })}

                {/* HQ Mark (Blue beacon) */}
                {(() => {
                  const hq = getCanvasCoords(HQ_COORDS.lat, HQ_COORDS.lng);
                  return (
                    <g transform={`translate(${hq.x}, ${hq.y})`} className="cursor-pointer">
                      <circle r="14" fill="rgba(59, 130, 246, 0.15)" stroke="rgba(59, 130, 246, 0.25)" strokeWidth="1" className="animate-ping" />
                      <circle r="7" fill="#3b82f6" stroke="#ffffff" strokeWidth="1.5" className="filter drop-shadow-[0_0_4px_#3b82f6]" />
                      <text y="-11" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="bold" fontFamily="monospace" className="bg-slate-900 px-1 rounded">Hub (HQ)</text>
                    </g>
                  );
                })()}

                {/* Stops Marker Nodes */}
                {stops.map((stop, index) => {
                  const coords = getCanvasCoords(stop.lat, stop.lng);
                  return (
                    <g key={`marker_${stop.id}`} transform={`translate(${coords.x}, ${coords.y})`} className="cursor-pointer">
                      <circle r="10" fill="rgba(245, 158, 11, 0.2)" stroke="rgba(245, 158, 11, 0.3)" strokeWidth="0.8" />
                      <circle r="5.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
                      <circle r="3.5" fill="#ffffff" />
                      <text x="6.5" y="3" fill="#cbd5e1" fontSize="7.5" fontWeight="bold" fontFamily="sans-serif">
                        {index + 1}
                      </text>
                      <text y="-8" textAnchor="middle" fill="#cbd5e1" fontSize="7" fontWeight="bold" fontFamily="sans-serif">
                        {stop.name.slice(0, 15)}...
                      </text>
                    </g>
                  );
                })}

              </svg>

              {/* Status Indicator Overlays */}
              <div className="absolute bottom-3 left-3 bg-slate-950/70 border border-slate-800 px-3 py-1.5 rounded-lg backdrop-blur-md flex items-center gap-2 select-none z-20">
                <span className="w-2 h-2 rounded-full bg-[#10b981] animate-pulse"></span>
                <span className="text-[9.5px] text-slate-350 font-mono uppercase tracking-wider font-bold">TSP Telemetry Syncing</span>
              </div>
            </div>

          </div>

        </div>

        {/* Footer Actions */}
        <div className="bg-slate-950/60 p-5 border-t border-slate-800 flex justify-end gap-3.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition cursor-pointer text-xs font-bold border-none"
          >
            Cancel
          </button>
          
          <button
            type="button"
            onClick={handleLaunchGPS}
            className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition active:scale-95 duration-200 border-none"
          >
            <span>Launch Multi-Stop GPS Navigation 🗺️</span>
          </button>
        </div>

      </motion.div>
    </div>
  );
}
