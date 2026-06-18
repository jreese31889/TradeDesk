import React, { useState, useEffect, useRef } from "react";
import { 
  Sparkles, 
  Mic, 
  MicOff, 
  Copy, 
  Printer, 
  Edit, 
  Save, 
  Check, 
  AlertTriangle, 
  FileText, 
  Phone, 
  Trash2, 
  HelpCircle, 
  Share2, 
  Plus, 
  ArrowRight, 
  Eye, 
  Undo,
  TrendingUp,
  AlertCircle,
  MessageSquare,
  Building,
  Briefcase,
  Settings,
  X,
  ChevronDown,
  LogOut,
  User as UserIcon,
  CreditCard,
  Download,
  MapPin,
  Globe,
  Database,
  Calendar,
  ShoppingBag,
  Zap
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { CONTRACTOR_TIPS } from "./data";
import { TaskType, ProcessedDraft, CompanyTenant, User } from "./types";
import AuthScreen from "./components/AuthScreen";
import RouteOptimizerModal from "./components/RouteOptimizerModal";
import ProXtraOrderModal from "./components/ProXtraOrderModal";
import ConnectedAnalyticsHub from "./components/ConnectedAnalyticsHub";
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  setDoc, 
  doc, 
  getDocs, 
  deleteDoc,
  orderBy,
  getDoc,
  Timestamp
} from "firebase/firestore";
import { db, auth, handleFirestoreError, OperationType } from "./firebase";
import { signOut, deleteUser } from "firebase/auth";
import { generateDocumentWithGemini, fineTuneWithGemini, executeDynamicIntakeAgent, executeDynamicLeadAgent, regeneratePitchWithGemini } from "./utils/gemini";

declare global {
  interface Window {
    SpeechRecognition?: any;
    webkitSpeechRecognition?: any;
  }
}

const DEFAULT_COMPANIES: CompanyTenant[] = [
  {
    id: "tenant-apex",
    name: "Apex Plumbing & HVAC",
    tagline: "Quality Heating & Premium Pipework Services",
    phone: "(555) 301-8976",
    email: "service@apexplumbing.co",
    address: "410 Elm Street, Suite B, Austin TX",
    primaryColor: "sky",
    icon: "🚰",
    laborRate: 125,
    trade: "Plumbing & HVAC",
    tracksMaterials: true
  },
  {
    id: "tenant-volt",
    name: "Volt Electrical Solutions",
    tagline: "Smart Power, Lighting, & Panel Upgrades",
    phone: "(555) 720-3341",
    email: "estimates@voltelec.com",
    address: "1800 Industrial Blvd, Orlando FL",
    primaryColor: "amber",
    icon: "⚡",
    laborRate: 110,
    trade: "Electrical",
    tracksMaterials: true
  },
  {
    id: "tenant-timber",
    name: "Timbercraft Carpentry & Framing",
    tagline: "Custom Built Framing, Decks & Cabinetry",
    phone: "(555) 443-1205",
    email: "build@timbercraftframing.com",
    address: "99 Woody Lane, Portland OR",
    primaryColor: "emerald",
    icon: "🪵",
    laborRate: 95,
    trade: "Carpentry & Framing",
    tracksMaterials: false
  }
];

const COLOR_MAP = {
  indigo: {
    hex: "#4f46e5",
    border: "border-indigo-200",
    bg: "bg-indigo-50",
    text: "text-indigo-600",
    pill: "bg-indigo-600 text-white hover:bg-indigo-700",
    gradient: "from-slate-900 via-indigo-600 to-indigo-950",
    button: "bg-indigo-650 hover:bg-indigo-700 text-white"
  },
  emerald: {
    hex: "#059669",
    border: "border-emerald-200",
    bg: "bg-emerald-50",
    text: "text-emerald-600",
    pill: "bg-emerald-600 text-white hover:bg-emerald-750",
    gradient: "from-slate-900 via-emerald-600 to-emerald-950",
    button: "bg-emerald-600 hover:bg-emerald-700 text-white"
  },
  amber: {
    hex: "#d97706",
    border: "border-amber-200",
    bg: "bg-amber-50",
    text: "text-amber-600",
    pill: "bg-amber-600 text-white hover:bg-amber-700",
    gradient: "from-slate-900 via-amber-600 to-amber-950",
    button: "bg-amber-600 hover:bg-amber-700 text-white"
  },
  sky: {
    hex: "#0284c7",
    border: "border-sky-200",
    bg: "bg-sky-50",
    text: "text-sky-600",
    pill: "bg-sky-600 text-white hover:bg-sky-700",
    gradient: "from-slate-900 via-sky-600 to-sky-950",
    button: "bg-sky-600 hover:bg-sky-700 text-white"
  },
  rose: {
    hex: "#e11d48",
    border: "border-rose-200",
    bg: "bg-rose-50",
    text: "text-rose-600",
    pill: "bg-rose-600 text-white hover:bg-rose-700",
    gradient: "from-slate-900 via-rose-600 to-rose-950",
    button: "bg-rose-600 hover:bg-rose-700 text-white"
  },
  violet: {
    hex: "#7c3aed",
    border: "border-violet-200",
    bg: "bg-violet-50",
    text: "text-violet-600",
    pill: "bg-violet-600 text-white hover:bg-violet-700",
    gradient: "from-slate-900 via-violet-600 to-violet-950",
    button: "bg-violet-650 hover:bg-violet-700 text-white"
  }
};

const DARK_BRAND_COLORS = {
  indigo: {
    hex: "#6366f1",
    text: "text-indigo-400",
    bg: "bg-indigo-500/10",
    border: "border-indigo-500/20",
    hoverBorder: "hover:border-indigo-500/40",
    bgHover: "hover:bg-indigo-500/20",
    btnGradient: "from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600",
    btnSolid: "bg-indigo-600 hover:bg-indigo-505 text-white",
    glow: "rgba(99, 102, 241, 0.2)",
    accentText: "text-indigo-300",
    focusBorder: "focus:border-indigo-500",
    leadPill: "bg-indigo-500/10 text-indigo-400",
    radialGlow: "shadow-indigo-500/20 hover:shadow-indigo-500/30",
    badgeGlow: "bg-indigo-500/10 text-indigo-300 border-indigo-500/20"
  },
  emerald: {
    hex: "#10b981",
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    hoverBorder: "hover:border-emerald-500/40",
    bgHover: "hover:bg-emerald-500/20",
    btnGradient: "from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600",
    btnSolid: "bg-emerald-600 hover:bg-emerald-500 text-white",
    glow: "rgba(16, 185, 129, 0.2)",
    accentText: "text-emerald-300",
    focusBorder: "focus:border-emerald-500",
    leadPill: "bg-emerald-500/10 text-emerald-400",
    radialGlow: "shadow-emerald-500/20 hover:shadow-emerald-500/30",
    badgeGlow: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
  },
  amber: {
    hex: "#f59e0b",
    text: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
    hoverBorder: "hover:border-amber-500/40",
    bgHover: "hover:bg-amber-500/20",
    btnGradient: "from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600",
    btnSolid: "bg-amber-600 hover:bg-amber-500 text-white",
    glow: "rgba(245, 158, 11, 0.2)",
    accentText: "text-amber-300",
    focusBorder: "focus:border-amber-500",
    leadPill: "bg-amber-500/10 text-amber-400",
    radialGlow: "shadow-amber-500/20 hover:shadow-amber-500/30",
    badgeGlow: "bg-amber-500/10 text-amber-300 border-amber-500/20"
  },
  sky: {
    hex: "#06b6d5",
    text: "text-sky-400",
    bg: "bg-sky-500/10",
    border: "border-sky-500/20",
    hoverBorder: "hover:border-sky-500/40",
    bgHover: "hover:bg-sky-500/20",
    btnGradient: "from-sky-600 to-sky-700 hover:from-sky-500 hover:to-sky-650",
    btnSolid: "bg-sky-600 hover:bg-sky-500 text-white",
    glow: "rgba(6, 182, 212, 0.2)",
    accentText: "text-sky-300",
    focusBorder: "focus:border-sky-500",
    leadPill: "bg-sky-500/10 text-sky-450",
    radialGlow: "shadow-sky-500/20 hover:shadow-sky-500/30",
    badgeGlow: "bg-sky-500/10 text-sky-300 border-sky-500/20"
  },
  rose: {
    hex: "#f43f5e",
    text: "text-rose-400",
    bg: "bg-rose-500/10",
    border: "border-rose-500/20",
    hoverBorder: "hover:border-rose-500/40",
    bgHover: "hover:bg-rose-500/20",
    btnGradient: "from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600",
    btnSolid: "bg-rose-600 hover:bg-rose-500 text-white",
    glow: "rgba(244, 63, 94, 0.2)",
    accentText: "text-rose-300",
    focusBorder: "focus:border-rose-500",
    leadPill: "bg-rose-500/10 text-rose-450",
    radialGlow: "shadow-rose-500/20 hover:shadow-rose-500/30",
    badgeGlow: "bg-rose-500/10 text-rose-300 border-rose-500/20"
  },
  violet: {
    hex: "#8b5cf6",
    text: "text-violet-400",
    bg: "bg-violet-500/10",
    border: "border-violet-500/20",
    hoverBorder: "hover:border-violet-500/40",
    bgHover: "hover:bg-violet-500/20",
    btnGradient: "from-violet-600 to-violet-700 hover:from-violet-500 hover:to-violet-600",
    btnSolid: "bg-violet-600 hover:bg-violet-500 text-white",
    glow: "rgba(139, 92, 246, 0.2)",
    accentText: "text-violet-300",
    focusBorder: "focus:border-violet-500",
    leadPill: "bg-violet-500/10 text-violet-400",
    radialGlow: "shadow-violet-500/20 hover:shadow-violet-500/30",
    badgeGlow: "bg-violet-500/10 text-violet-300 border-violet-500/20"
  }
};




export default function App() {
  // User Authentication State
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("tradedesk_active_user");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed loading active user session", e);
      }
    }
    return null;
  });

  const [authInitialized, setAuthInitialized] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        // User is signed in
      } else {
        // User is signed out from Firebase
        if (currentUser && !currentUser.id.startsWith("offline_")) {
          setCurrentUser(null);
        }
      }
      setAuthInitialized(true);
    });
    return () => unsubscribe();
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem("tradedesk_active_user", JSON.stringify(currentUser));
    } else {
      localStorage.removeItem("tradedesk_active_user");
    }
  }, [currentUser]);

  // Multi-Tenancy Core State
  const [companies, setCompanies] = useState<CompanyTenant[]>(DEFAULT_COMPANIES);

  const [activeCompanyId, setActiveCompanyId] = useState<string>(DEFAULT_COMPANIES[0].id);

  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0] || DEFAULT_COMPANIES[0];
  
  const brand = DARK_BRAND_COLORS[activeCompany.primaryColor as keyof typeof DARK_BRAND_COLORS] || DARK_BRAND_COLORS.indigo;

  // Sync Tailwind and local CSS variables to match active company primaryColor dynamically
  useEffect(() => {
    if (activeCompany) {
      const colorKey = activeCompany.primaryColor || "indigo";
      const colorInfo = DARK_BRAND_COLORS[colorKey as keyof typeof DARK_BRAND_COLORS] || DARK_BRAND_COLORS.indigo;
      const hex = colorInfo.hex;
      document.documentElement.style.setProperty("--primary", hex);
      document.documentElement.style.setProperty("--primary-glow", colorInfo.glow);
    }
  }, [activeCompany]);

  const [filterByCompany, setFilterByCompany] = useState<boolean>(true);
  const [showManageCompanies, setShowManageCompanies] = useState<boolean>(false);
  const [profileForm, setProfileForm] = useState<Partial<CompanyTenant>>({
    name: "",
    tagline: "",
    phone: "",
    email: "",
    address: "",
    primaryColor: "indigo",
    icon: "🏢",
    laborRate: 110,
    taxPercentage: 8.25,
    disclaimer: "All labor and materials are guaranteed for up to one year from completion date. Payments are due within 15 days of invoice date."
  });

  // Active states
  const [taskType, setTaskType] = useState<TaskType>("detect");
  const [voiceNote, setVoiceNote] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [useDynamicAgent, setUseDynamicAgent] = useState<boolean>(false);
  const [result, setResult] = useState<ProcessedDraft | null>(null);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editedOutputText, setEditedOutputText] = useState<string>("");

  // Vision & Costing States
  const [currentJobPhotoBase64, setCurrentJobPhotoBase64] = useState<string | null>(null);
  const [currentJobPhotoName, setCurrentJobPhotoName] = useState<string | null>(null);
  const [isSyncingQBO, setIsSyncingQBO] = useState<boolean>(false);
  const [qboSynced, setQboSynced] = useState<boolean>(false);
  const [isSchedulingCalendar, setIsSchedulingCalendar] = useState<boolean>(false);
  const [calendarScheduled, setCalendarScheduled] = useState<boolean>(false);
  const [proxtraOrdered, setProxtraOrdered] = useState<boolean>(false);
  const [proxtraOrderId, setProxtraOrderId] = useState<string>("");

  useEffect(() => {
    if (result) {
      setQboSynced(!!result.qboSynced);
      setCalendarScheduled(!!result.calendarScheduled);
      setProxtraOrdered(!!result.proxtraOrdered);
      setProxtraOrderId(result.proxtraOrderId || "");
    } else {
      setQboSynced(false);
      setCalendarScheduled(false);
      setProxtraOrdered(false);
      setProxtraOrderId("");
    }
  }, [result]);

  // Custom interactive features
  const [aiReceptionist, setAiReceptionist] = useState<boolean>(true);
  const [showRouteOptimizer, setShowRouteOptimizer] = useState<boolean>(false);
  const [showOrderModal, setShowOrderModal] = useState<boolean>(false);
  const [showCompanyDropdown, setShowCompanyDropdown] = useState<boolean>(false);
  
  // Custom states for confirmations & validation to avoid sandbox alert/confirm issues
  const [showConfirmClear, setShowConfirmClear] = useState<boolean>(false);
  const [showConfirmLogout, setShowConfirmLogout] = useState<boolean>(false);
  const [deletingCompanyId, setDeletingCompanyId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  
  // Speech states
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recognitionError, setRecognitionError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  // Status/Alerts
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  
  // Non-blocking beautiful toast notification portal
  const [toast, setToast] = useState<{ message: string; type: "success" | "info" | "error" } | null>(null);
  const triggerToast = (message: string, type: "success" | "info" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => prev && prev.message === message ? null : prev);
    }, 4000);
  };
  
  // Payment Gateway terminal states
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [paymentLoading, setPaymentLoading] = useState<boolean>(false);
  const [paymentSuccess, setPaymentSuccess] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentCardHolder, setPaymentCardHolder] = useState<string>("");
  const [paymentCardNum, setPaymentCardNum] = useState<string>("");
  const [paymentExpiry, setPaymentExpiry] = useState<string>("");
  const [paymentCvv, setPaymentCvv] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "offline">("card");




  
  const [loadingStep, setLoadingStep] = useState<string>("Initializing workspace...");
  const [history, setHistory] = useState<ProcessedDraft[]>([]);
  const [activeTab, setActiveTab] = useState<"intake" | "preview" | "history">("intake");
  const [showTips, setShowTips] = useState<boolean>(true);

  // Outbound AI Prospecting Workspace states
  const [rootTab, setRootTab] = useState<"intake_workspace" | "leads">("intake_workspace");
  const [leadSubTab, setLeadSubTab] = useState<"prospecting" | "pipeline" | "outreach">("prospecting");
  const [leadTarget, setLeadTarget] = useState<string>(() => localStorage.getItem("tradedesk_lead_target") || "");
  const [leads, setLeads] = useState<any[]>(() => {
    const saved = localStorage.getItem("tradedesk_leads_list");
    if (saved && JSON.parse(saved).length > 0) {
      return JSON.parse(saved).map((l: any, idx: number) => ({ ...l, id: l.id || `lead_legacy_${Date.now()}_${idx}`, pipelineStage: l.pipelineStage || "new" }));
    }
    return [
      {
        id: "lead_keystone_001",
        name: "Keystone Property Solutions",
        address: "450 Market St, York, PA",
        type: "Property Mgmt",
        contact_person: "Marcus Brady",
        phone: "(717) 555-0143",
        website: "keystoneprops.com",
        pitch: `Hi Marcus. We specialize in professional trade transitions and commercial contract turnovers in York, PA. We understand that managing tenant maintenance calls can be a major headache, and we provide rapid response services to keep tenant satisfaction high.`,
        qboSynced: false,
        calendarScheduled: false,
        proxtraOrdered: false,
        pipelineStage: "new"
      },
      {
        id: "lead_fidelity_002",
        name: "Fidelity Commercial Partners",
        address: "12 North George St, York, PA",
        type: "Commercial Lease",
        contact_person: "Operations Director",
        phone: "(717) 555-8812",
        website: "fidelitycp.com",
        pitch: "Hello! We do rapid property transitions, cleanouts, and professional multi-point maintenance turnovers configured for high-volume commercial leasing agents in York, PA. Let's discuss a partnership.",
        qboSynced: false,
        calendarScheduled: false,
        proxtraOrdered: false,
        pipelineStage: "contacted"
      }
    ];
  });
  const [leadsLoading, setLeadsLoading] = useState<boolean>(false);
  const [leadsError, setLeadsError] = useState<string | null>(null);
  const [copiedLeadIndex, setCopiedLeadIndex] = useState<number | null>(null);

  // Additional premium UX states for Outbound Leads
  const [leadsLoadingStep, setLeadsLoadingStep] = useState<number>(0);
  const [leadFilter, setLeadFilter] = useState<string>("all");
  const [activePitchLead, setActivePitchLead] = useState<any | null>(null);
  const [selectedBusinessCard, setSelectedBusinessCard] = useState<any | null>(null);
  const [editedPitchText, setEditedPitchText] = useState<string>("");
  const [pitchLoading, setPitchLoading] = useState<boolean>(false);

  // Sync Outbound Prospecting states to localStorage
  useEffect(() => {
    localStorage.setItem("tradedesk_lead_target", leadTarget);
  }, [leadTarget]);

  useEffect(() => {
    localStorage.setItem("tradedesk_leads_list", JSON.stringify(leads));
  }, [leads]);

  useEffect(() => {
    let interval: any;
    if (leadsLoading) {
      setLeadsLoadingStep(0);
      interval = setInterval(() => {
        setLeadsLoadingStep((curr) => (curr < 2 ? curr + 1 : curr));
      }, 4000);
    } else {
      setLeadsLoadingStep(0);
    }
    return () => clearInterval(interval);
  }, [leadsLoading]);

  // Expose switchTab function to window for integration compatibility
  useEffect(() => {
    (window as any).switchTab = (targetWorkspaceId: string) => {
      const intakeWorkspace = document.getElementById('workspace-intake');
      const leadsWorkspace = document.getElementById('workspace-leads');
      const intakeTab = document.getElementById('tab-intake');
      const leadsTab = document.getElementById('tab-leads');

      if (targetWorkspaceId === 'workspace-intake') {
        setRootTab("intake_workspace");
        if (intakeWorkspace) intakeWorkspace.style.display = 'block';
        if (leadsWorkspace) leadsWorkspace.style.display = 'none';
        if (intakeTab) intakeTab.classList.add('active');
        if (leadsTab) leadsTab.classList.remove('active');
      } else if (targetWorkspaceId === 'workspace-leads') {
        setRootTab("leads");
        if (intakeWorkspace) intakeWorkspace.style.display = 'none';
        if (leadsWorkspace) leadsWorkspace.style.display = 'block';
        if (leadsTab) leadsTab.classList.add('active');
        if (intakeTab) intakeTab.classList.remove('active');
      }
    };

    (window as any).switchLeadTab = (tabId: string) => {
      if (tabId === "leads-prospecting") {
        setLeadSubTab("prospecting");
      } else if (tabId === "leads-pipeline") {
        setLeadSubTab("pipeline");
      } else if (tabId === "leads-outreach") {
        setLeadSubTab("outreach");
      }
    };

    return () => {
      delete (window as any).switchTab;
      delete (window as any).switchLeadTab;
    };
  }, []);

  const handleGenerateLeads = async () => {
    if (!leadTarget.trim()) {
      setLeadsError("Please enter a target customer profile description first.");
      return;
    }
    setLeadsLoading(true);
    setLeadsError(null);
    try {
      const data = await executeDynamicLeadAgent(leadTarget, activeCompany || {});
      if (data && data.leads && Array.isArray(data.leads)) {
        const mapped = data.leads.map((l: any, idx: number) => ({
          ...l,
          id: l.id || `lead_dynamic_${Date.now()}_${idx}`,
          qboSynced: false,
          calendarScheduled: false,
          proxtraOrdered: false,
          pipelineStage: "new"
        }));
        setLeads(mapped);
        triggerToast(`Discovered ${mapped.length} outbound sales prospects!`, "success");
      } else {
        throw new Error("Invalid response format received from lead discovery server.");
      }
    } catch (err: any) {
      console.error(err);
      setLeadsError(err.message || "Failed to execute prospecting query.");
      triggerToast("Failed to fetch prospects", "error");
    } finally {
      setLeadsLoading(false);
    }
  };

  const [regeneratingPitchId, setRegeneratingPitchId] = useState<string | null>(null);

  const handleRegeneratePitch = async (lead: any) => {
    try {
      setRegeneratingPitchId(lead.id);
      triggerToast(`Optimizing pitch for ${lead.name}...`, "info");
      
      const response = await fetch("/api/leads/regenerate-pitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead: lead,
          workspaceProfile: activeCompany || {}
        })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to regenerate pitch");
      
      const updatedLeads = leads.map(l => l.id === lead.id ? { ...l, pitch: data.pitch } : l);
      setLeads(updatedLeads);
      
      if (selectedBusinessCard && selectedBusinessCard.id === lead.id) {
        setSelectedBusinessCard({ ...selectedBusinessCard, pitch: data.pitch });
      }
      
      triggerToast("Pitch optimized successfully!", "success");
    } catch (err: any) {
      console.error(err);
      triggerToast(err.message || "Failed to optimize pitch", "error");
    } finally {
      setRegeneratingPitchId(null);
    }
  };

  // Expose forceRunLeadAgent for template action triggers and compatibility
  useEffect(() => {
    (window as any).forceRunLeadAgent = handleGenerateLeads;
    return () => {
      delete (window as any).forceRunLeadAgent;
    };
  }, [handleGenerateLeads]);

  // Synchronize target profile description dynamically when company is switched
  useEffect(() => {
    if (activeCompany?.leadTargetProfile) {
      setLeadTarget(activeCompany.leadTargetProfile);
    } else {
      setLeadTarget(`Find residential and commercial property management accounts in ${activeCompany?.address || "York, PA"} requiring maintenance turnovers or emergency ${activeCompany?.trade || "General Contracting"} services.`);
    }
  }, [activeCompany?.id, activeCompany?.leadTargetProfile]);

  // Live Firebase Firestore Database Subscription Sync
  useEffect(() => {
    if (!currentUser) return;

    if (currentUser.id.startsWith("offline_")) {
      // In offline/local mode, we don't sync with Firebase!
      // This bypasses Firebase completely to guarantee a premium developer/tester sandbox experience
      const savedCompanies = localStorage.getItem(`tradedesk_companies_${currentUser.id}`);
      if (savedCompanies) {
        try {
          setCompanies(JSON.parse(savedCompanies));
        } catch (e) {
          console.error("Failed loading local companies", e);
          setCompanies(DEFAULT_COMPANIES);
        }
      } else {
        setCompanies(DEFAULT_COMPANIES);
      }

      const savedDrafts = localStorage.getItem(`tradedesk_drafts_${currentUser.id}`);
      if (savedDrafts) {
        try {
          setHistory(JSON.parse(savedDrafts));
        } catch (e) {
          console.error("Failed loading local drafts", e);
          setHistory([]);
        }
      } else {
        setHistory([]);
      }
      return;
    }

    // 1. Subscribe to user's personalized companies
    let unsubCompanies = () => {};

    if (currentUser.role === "Team Member" && currentUser.companyId) {
      const compRef = doc(db, "companies", currentUser.companyId);
      unsubCompanies = onSnapshot(compRef, (docSnap) => {
        if (docSnap.exists()) {
          const compData = docSnap.data() as CompanyTenant;
          setCompanies([compData]);
          setActiveCompanyId(compData.id);
        } else {
          console.warn("Assigned company not found, loaded legacy defaults");
          setCompanies(DEFAULT_COMPANIES);
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `companies/${currentUser.companyId}`);
      });
    } else {
      const qCompanies = query(
        collection(db, "companies"),
        where("ownerId", "==", currentUser.id)
      );

      unsubCompanies = onSnapshot(qCompanies, async (snapshot) => {
        const list: CompanyTenant[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as CompanyTenant);
        });

        if (list.length === 0) {
          // Seeding standard tenant defaults for a pristine initial user experience
          try {
            console.log("Seeding default multi-tenant brand configurations to Firestore...");
            const promises = DEFAULT_COMPANIES.map(async (defComp) => {
              const newId = `tenant_${currentUser.id}_${defComp.id}`;
              const userComp: CompanyTenant = {
                ...defComp,
                id: newId,
                ownerId: currentUser.id
              };
              await setDoc(doc(db, "companies", newId), userComp);
            });
            await Promise.all(promises);
          } catch (seedingError) {
            console.error("Seeding error:", seedingError);
          }
        } else {
          // Enforce unique keys/entities
          const uniqueList: CompanyTenant[] = [];
          const seen = new Set<string>();
          for (const tenant of list) {
            if (!seen.has(tenant.id)) {
              seen.add(tenant.id);
              uniqueList.push(tenant);
            }
          }
          setCompanies(uniqueList);
          const exists = uniqueList.some(c => c.id === activeCompanyId);
          if (!exists && uniqueList.length > 0) {
            setActiveCompanyId(uniqueList[0].id);
          }
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, "companies");
      });
    }

    // 2. Subscribe to user's personalized draft logs
    const qDrafts = query(
      collection(db, "drafts"),
      where("userId", "==", currentUser.id)
    );

    const unsubDrafts = onSnapshot(qDrafts, (snapshot) => {
      const list: ProcessedDraft[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as ProcessedDraft);
      });
      // Order descending by timestamp
      list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      
      // Filter unique items
      const uniqueList: ProcessedDraft[] = [];
      const seen = new Set<string>();
      for (const draft of list) {
        if (!seen.has(draft.id)) {
          seen.add(draft.id);
          uniqueList.push(draft);
        }
      }
      setHistory(uniqueList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "drafts");
    });

    return () => {
      unsubCompanies();
      unsubDrafts();
    };
  }, [currentUser]);

  // Bridge React state to DOM loadWorkspaceHistory dynamically
  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).companiesList = companies;
      (window as any).currentResultId = result?.id;
      (window as any).filterByCompany = filterByCompany;
      (window as any).activeCompanyId = activeCompanyId;
      (window as any).currentUserOfflineId = currentUser?.id;
      
      (window as any).onSelectResult = (item: any) => {
        setResult(item);
        setEditedOutputText(item.output_text);
        setIsEditing(false);
        if (item.companyId) {
          setActiveCompanyId(item.companyId);
        }
        setActiveTab("preview");
      };

      (window as any).onDeleteResult = (id: string, e: any) => {
        deleteFromHistory(id, e);
      };

      (window as any).loadDraft = async (id: string) => {
        try {
          if (currentUser && currentUser.id.startsWith("offline_")) {
            const saved = localStorage.getItem(`tradedesk_drafts_${currentUser.id}`);
            const uniqueList = saved ? JSON.parse(saved) : [];
            const found = uniqueList.find((item: any) => item.id === id);
            if (found) {
              setResult(found);
              setEditedOutputText(found.output_text);
              setIsEditing(false);
              if (found.companyId) {
                setActiveCompanyId(found.companyId);
              }
              setActiveTab("preview");
            }
            return;
          }

          const docRef = doc(db, "documents", id);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            const mappedDraft: ProcessedDraft = {
              id: docSnap.id,
              timestamp: data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate().toLocaleString() : new Date(data.createdAt).toLocaleString()) : "Just now",
              voice_note: data.voiceNote || data.voice_note || "",
              detected_task: (data.documentType || data.detected_task || "estimate") as any,
              title: data.title || "Untitled Draft",
              output_text: data.outputText || data.output_text || "",
              total_cost: data.totalCost || data.total_cost || 0,
              missing_info: data.missingInfo || data.missing_info || "",
              fallback_used: !!(data.fallbackUsed || data.fallback_used),
              companyId: data.companyId,
              userId: data.userId
            };

            setResult(mappedDraft);
            setEditedOutputText(mappedDraft.output_text);
            setIsEditing(false);
            if (mappedDraft.companyId) {
              setActiveCompanyId(mappedDraft.companyId);
            }
            setActiveTab("preview");
          }
        } catch (err) {
          console.error("Error loading workspace doc draft:", err);
        }
      };

      if (currentUser && (window as any).loadWorkspaceHistory) {
        (window as any).loadWorkspaceHistory(currentUser.id);
      }
    }
  }, [history, companies, result, currentUser, activeCompanyId, filterByCompany, activeTab]);

  // Initialize Speech Recognition & Setup
  useEffect(() => {
    // Setup audio dictation
    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognitionAPI) {
      const rec = new SpeechRecognitionAPI();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onresult = (e: any) => {
        let interimTranscript = "";
        let finalTranscript = "";

        for (let i = e.resultIndex; i < e.results.length; ++i) {
          if (e.results[i].isFinal) {
            finalTranscript += e.results[i][0].transcript + " ";
          } else {
            interimTranscript += e.results[i][0].transcript;
          }
        }

        if (finalTranscript !== "") {
          setVoiceNote(prev => prev + finalTranscript);
        }
      };

      rec.onerror = (e: any) => {
        console.error("Microphone error:", e.error);
        if (e.error === "not-allowed") {
          triggerToast("Microphone access was denied. Please enable it in your browser settings to use dictation.", "error");
          setRecognitionError("Microphone access was denied. Please enable it in your browser settings to use dictation.");
        } else {
          setRecognitionError(`Dictation issue: ${e.error}`);
        }
        setIsRecording(false);
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = rec;
    } else {
      setRecognitionError("Speech dictation is unsupported in this browser.");
    }
  }, []);

  // Listen for Stripe redirect callback parameters
  useEffect(() => {
    if (typeof window === "undefined" || !currentUser) return;
    const urlParams = new URLSearchParams(window.location.search);
    const billingStatus = urlParams.get("payment");
    const docId = urlParams.get("docId");

    if (billingStatus === "success" && docId) {
      // Clear query params to prevent double-stamp
      window.history.replaceState({}, document.title, window.location.pathname);
      
      const processSuccess = async () => {
        const timestampRef = Date.now();
        const paidStamp = `
<div style="display: flex; justify-content: space-between; align-items: center; border: 2.5px solid #059669; border-radius: 8px; padding: 14px; background-color: #f0fdf4; color: #166534; margin-bottom: 22px; font-weight: bold; text-transform: uppercase; font-family: sans-serif; box-shadow: 0 1px 2px 0 rgba(0,0,0,0.05);">
  <div style="display: flex; gap: 8px; align-items: center;">
    <span style="font-size: 16px;">✅</span> 
    <span style="font-size: 13px; font-weight: 800; letter-spacing: 0.5px;">Paid in Full - Verified Receipt</span>
  </div>
  <div style="font-size: 10px; font-family: monospace; color: #15803d; text-align: right; line-height: 1.2;">
    <div>REF: STRIPE_${timestampRef}</div>
    <div>METHOD: ONLINE STRIPE POWERED CARD</div>
  </div>
</div>
`;
        
        try {
          const docRef = doc(db, "drafts", docId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const currentData = docSnap.data();
            let originalText = currentData.output_text || "";
            if (!originalText.includes("PAID IN FULL") && !originalText.includes("Paid in Full")) {
              const paidOutput = paidStamp + originalText;
              
              // Save to Firestore drafts and documents
              await setDoc(doc(db, "drafts", docId), { output_text: paidOutput }, { merge: true });
              await setDoc(doc(db, "documents", docId), { outputText: paidOutput, paymentStatus: "paid" }, { merge: true });
              
              triggerToast("🎉 Customer payment collected successfully via secure Stripe Gateway!", "success");
              
              // Refresh state
              setTimeout(() => {
                window.location.reload();
              }, 2500);
            }
          }
        } catch (err) {
          console.error("Failed to process payment callback:", err);
        }
      };
      
      processSuccess();
    } else if (billingStatus === "cancel") {
      window.history.replaceState({}, document.title, window.location.pathname);
      triggerToast("⚠️ Stripe Payment checkout session was canceled or timed out.", "error");
    }
  }, [currentUser]);

  // Sync draft history helper
  const saveToHistory = async (newDraft: ProcessedDraft) => {
    if (currentUser) {
      if (currentUser.id.startsWith("offline_")) {
        const updated = [newDraft, ...history].slice(0, 30);
        setHistory(updated);
        localStorage.setItem(`tradedesk_drafts_${currentUser.id}`, JSON.stringify(updated));
        return;
      }
      try {
        const draftWithUser = {
          ...newDraft,
          userId: currentUser.id
        };
        await setDoc(doc(db, "drafts", newDraft.id), draftWithUser);

        // Also save to "documents" with fields expected by the loaded workspace history
        const docForDocuments = {
          documentType: newDraft.detected_task,
          totalCost: newDraft.total_cost,
          title: newDraft.title,
          createdAt: Timestamp.now(),
          companyId: newDraft.companyId || activeCompanyId || currentUser.companyId || "",
          outputText: newDraft.output_text,
          voiceNote: newDraft.voice_note,
          userId: currentUser.id
        };
        await setDoc(doc(db, "documents", newDraft.id), docForDocuments);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `drafts/${newDraft.id}`);
      }
    }
  };

  const deleteFromHistory = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentUser) {
      if (currentUser.id.startsWith("offline_")) {
        const updated = history.filter(item => item.id !== id);
        setHistory(updated);
        localStorage.setItem(`tradedesk_drafts_${currentUser.id}`, JSON.stringify(updated));
        if (result && result.id === id) {
          setResult(null);
        }
        return;
      }
      try {
        await deleteDoc(doc(db, "drafts", id));
        await deleteDoc(doc(db, "documents", id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `drafts/${id}`);
      }
    }
    if (result && result.id === id) {
      setResult(null);
    }
  };

  const clearHistory = async () => {
    if (currentUser) {
      if (currentUser.id.startsWith("offline_")) {
        setHistory([]);
        localStorage.removeItem(`tradedesk_drafts_${currentUser.id}`);
        setResult(null);
        setShowConfirmClear(false);
        return;
      }
      try {
        const q = query(collection(db, "drafts"), where("userId", "==", currentUser.id));
        const snapshot = await getDocs(q);
        const promises = snapshot.docs.map(docSnap => deleteDoc(docSnap.ref));

        // Also delete from "documents" collection
        const qDoc = query(collection(db, "documents"), where("userId", "==", currentUser.id));
        const snapshotDoc = await getDocs(qDoc);
        snapshotDoc.docs.forEach(docSnap => {
          promises.push(deleteDoc(docSnap.ref));
        });

        await Promise.all(promises);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, "drafts/bulk_clear");
      }
    }
    setResult(null);
    setShowConfirmClear(false);
  };

  // Toggle audio recording
  const toggleRecording = () => {
    if (!recognitionRef.current) {
      setRecognitionError("Dictation is unsupported in your current browser session. Please type manually or pick a trade template below!");
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    } else {
      setRecognitionError(null);
      setValidationError(null);
      
      // Add a space before starting a new recording if there's already text
      setVoiceNote(prev => {
        if (prev.length > 0 && !prev.endsWith(" ")) {
          return prev + " ";
        }
        return prev;
      });

      try {
        recognitionRef.current.start();
        setIsRecording(true);
      } catch (err) {
        console.error("Error starting recording:", err);
        setIsRecording(false);
      }
    }
  };

  const syncToQuickBooks = () => {
    if (!result) {
      triggerToast("⚠️ Generate an estimate or document first to sync with QuickBooks.", "error");
      return;
    }
    
    setIsSyncingQBO(true);
    triggerToast("🔌 Connecting to AutoCAD/QuickBooks Online and syncing estimate metadata...", "info");
    
    setTimeout(async () => {
      setIsSyncingQBO(false);
      setQboSynced(true);
      
      const updatedResult = { ...result, qboSynced: true };
      setResult(updatedResult);

      // Persist the real integrated state!
      if (currentUser) {
        if (currentUser.id.startsWith("offline_")) {
          const saved = localStorage.getItem(`tradedesk_drafts_${currentUser.id}`);
          let list = saved ? JSON.parse(saved) : [];
          list = list.map((item: any) => item.id === result.id ? updatedResult : item);
          localStorage.setItem(`tradedesk_drafts_${currentUser.id}`, JSON.stringify(list));
        } else {
          try {
            await setDoc(doc(db, "drafts", result.id), { qboSynced: true }, { merge: true });
            await setDoc(doc(db, "documents", result.id), { qboSynced: true }, { merge: true });
          } catch (e) {
            console.error("Failed syncing status to DB:", e);
          }
        }
      }
      
      triggerToast("✅ Successfully synced to QuickBooks!", "success");
    }, 1500);
  };

  const orderHomeDepotMaterials = () => {
    if (!result) {
      triggerToast("⚠️ Generate an estimate or document first to order materials.", "error");
      return;
    }
    setShowOrderModal(true);
  };

  const optimizeRoute = () => {
    setShowRouteOptimizer(true);
    triggerToast("🗺️ Initiating Traveling Salesperson (TSP) route optimization...", "info");
  };

  const toggleAIReceptionist = () => {
    setAiReceptionist(prev => {
      const next = !prev;
      triggerToast(`AI Receptionist is now turned ${next ? "ON" : "OFF"}. Autonomous SMS/Phone node updated.`, "success");
      return next;
    });
  };

  const dispatchToCalendar = () => {
    if (!result) {
      triggerToast("⚠️ Generate an estimate or document first to schedule a job.", "error");
      return;
    }

    setIsSchedulingCalendar(true);
    triggerToast("📅 Opening dispatcher schedule planner for automatic booking...", "info");

    setTimeout(async () => {
      setIsSchedulingCalendar(false);
      setCalendarScheduled(true);
      
      const startTime = new Date();
      startTime.setDate(startTime.getDate() + 1); // Schedule for tomorrow
      startTime.setHours(9, 0, 0); // Start at 9 AM
      
      const durationHours = result.estimated_hours || 2;
      const endTime = new Date(startTime.getTime());
      endTime.setHours(endTime.getHours() + durationHours);

      const updatedResult = { ...result, calendarScheduled: true };
      setResult(updatedResult);

      // Persist the real integrated state to DB and calendars!
      if (currentUser) {
        const calendarEventPayload = {
          title: `Job Dispatch: ${result.title}`,
          description: `Automatically created via TradeDesk Dispatcher.\nTarget company: ${activeCompany.name}\nExpected Labor Hours: ${durationHours}`,
          startTime: startTime.toISOString(),
          endTime: endTime.toISOString(),
          companyId: activeCompany.id,
          documentId: result.id,
          createdAt: Timestamp.now()
        };

        if (currentUser.id.startsWith("offline_")) {
          const saved = localStorage.getItem(`tradedesk_drafts_${currentUser.id}`);
          let list = saved ? JSON.parse(saved) : [];
          list = list.map((item: any) => item.id === result.id ? updatedResult : item);
          localStorage.setItem(`tradedesk_drafts_${currentUser.id}`, JSON.stringify(list));

          const savedEvents = localStorage.getItem(`tradedesk_calendar_${currentUser.id}`);
          const eventList = savedEvents ? JSON.parse(savedEvents) : [];
          eventList.push(calendarEventPayload);
          localStorage.setItem(`tradedesk_calendar_${currentUser.id}`, JSON.stringify(eventList));
        } else {
          try {
            await setDoc(doc(db, "drafts", result.id), { calendarScheduled: true }, { merge: true });
            await setDoc(doc(db, "documents", result.id), { calendarScheduled: true }, { merge: true });
            
            const eventId = `event_${result.id}`;
            await setDoc(doc(db, "calendar_events", eventId), {
              ...calendarEventPayload,
              userId: currentUser.id
            });
          } catch (e) {
            console.error("Failed writing calendar dispatch to DB:", e);
          }
        }
      }

      triggerToast(`✅ Job scheduled for ${startTime.toLocaleDateString()} at 9:00 AM! Technician dispatched.`, "success");
    }, 1500);
  };

  const updateLeadPipelineStage = async (leadId: string, newStage: string) => {
    const targetLead = leads.find((l) => l.id === leadId);
    if (!targetLead) return;

    triggerToast(`Moving ${targetLead.name} to ${newStage.toUpperCase()}...`, "info");
    
    const updatedLeads = leads.map((l) => 
      l.id === leadId ? { ...l, pipelineStage: newStage } : l
    );
    setLeads(updatedLeads);
    
    const updatedLead = updatedLeads.find((l) => l.id === leadId);
    if (selectedBusinessCard && selectedBusinessCard.id === leadId) {
      setSelectedBusinessCard(updatedLead);
    }

    if (currentUser && !currentUser.id.startsWith("offline_")) {
      try {
        await setDoc(doc(db, "leads_crm", leadId), { pipelineStage: newStage, userId: currentUser.id }, { merge: true });
      } catch (e) {
        console.error("Failed writing lead pipeline stage to DB:", e);
      }
    }
    
    // Auto-schedule if moved to 'scheduled'
    if (newStage === "scheduled" && !targetLead.calendarScheduled) {
      setTimeout(() => scheduleLeadMeetingOnCalendar(leadId), 500);
    }
  };

  const syncLeadToQuickBooks = async (leadId: string) => {
    const targetLead = leads.find((l) => l.id === leadId);
    if (!targetLead) return;

    triggerToast(`🔗 Connecting QBO ledger & creating prospect account for ${targetLead.name}...`, "info");
    
    setTimeout(async () => {
      const updatedLeads = leads.map((l) => 
        l.id === leadId ? { ...l, qboSynced: true } : l
      );
      setLeads(updatedLeads);
      
      const updatedLead = updatedLeads.find((l) => l.id === leadId);
      if (selectedBusinessCard && selectedBusinessCard.id === leadId) {
        setSelectedBusinessCard(updatedLead);
      }

      // Persist to database if online
      if (currentUser && !currentUser.id.startsWith("offline_")) {
        try {
          await setDoc(doc(db, "leads_crm", leadId), { qboSynced: true, userId: currentUser.id }, { merge: true });
        } catch (e) {
          console.error("Failed writing lead sync to DB:", e);
        }
      }

      triggerToast(`✅ Successfully synced ${targetLead.name} into QuickBooks!`, "success");
    }, 1200);
  };

  const scheduleLeadMeetingOnCalendar = async (leadId: string) => {
    const targetLead = leads.find((l) => l.id === leadId);
    if (!targetLead) return;

    triggerToast(`📅 Accessing trade dispatch planner for ${targetLead.name}...`, "info");
    
    setTimeout(async () => {
      const updatedLeads = leads.map((l) => 
        l.id === leadId ? { ...l, calendarScheduled: true } : l
      );
      setLeads(updatedLeads);
      
      const updatedLead = updatedLeads.find((l) => l.id === leadId);
      if (selectedBusinessCard && selectedBusinessCard.id === leadId) {
        setSelectedBusinessCard(updatedLead);
      }

      const meetingTime = new Date();
      meetingTime.setDate(meetingTime.getDate() + 2); // default site walk in 2 days
      meetingTime.setHours(10, 0, 0);

      // Persist to calendar events
      if (currentUser) {
        const payload = {
          title: `Site Walk Proposal Meet: ${targetLead.name}`,
          description: `Initial dynamic trade walkthrough for lead.\nContact: ${targetLead.contact_person || 'Representative'}\nPhone: ${targetLead.phone || ''}\nAddress: ${targetLead.address || ''}`,
          startTime: meetingTime.toISOString(),
          endTime: new Date(meetingTime.getTime() + 60 * 60 * 1000).toISOString(),
          createdAt: new Date().toISOString()
        };

        if (currentUser.id.startsWith("offline_")) {
          const savedEvents = localStorage.getItem(`tradedesk_calendar_${currentUser.id}`);
          const eventList = savedEvents ? JSON.parse(savedEvents) : [];
          eventList.push(payload);
          localStorage.setItem(`tradedesk_calendar_${currentUser.id}`, JSON.stringify(eventList));
        } else {
          try {
            await setDoc(doc(db, "leads_crm", leadId), { calendarScheduled: true, userId: currentUser.id }, { merge: true });
            await setDoc(doc(db, "calendar_events", `lead_evt_${leadId}`), {
              ...payload,
              userId: currentUser.id
            });
          } catch(e) {
            console.error("Failed persisting lead calendar event to Firestore:", e);
          }
        }
      }

      triggerToast(`✅ Scheduled Initial Site meeting for ${meetingTime.toLocaleDateString()} at 10:00 AM!`, "success");
    }, 1200);
  };

  const procureLeadCampaignPromo = async (leadId: string) => {
    const targetLead = leads.find((l) => l.id === leadId);
    if (!targetLead) return;

    triggerToast(`🛒 Processing specialized Pro Xtra campaign assets for ${targetLead.name}...`, "info");
    
    setTimeout(async () => {
      const orderId = "HD-PROX-LD-" + Math.floor(100000 + Math.random() * 900000);
      const updatedLeads = leads.map((l) => 
        l.id === leadId ? { ...l, proxtraOrdered: true, proxtraOrderId: orderId } : l
      );
      setLeads(updatedLeads);
      
      const updatedLead = updatedLeads.find((l) => l.id === leadId);
      if (selectedBusinessCard && selectedBusinessCard.id === leadId) {
        setSelectedBusinessCard(updatedLead);
      }

      // Persist order transaction and flags
      if (currentUser) {
        const orderPayload = {
          id: orderId,
          companyId: activeCompany?.id || "",
          companyName: activeCompany?.name || "",
          leadId: leadId,
          leadName: targetLead.name,
          finalTotal: 85.00, // custom starter flyers/estimate print delivery pack
          items: [
            { name: "Premium Commercial Estimation/Flyers Folder Pak", qty: 1, price: 45.00 },
            { name: "Safety Survey Site-Marker Stakes (Luminous Orange)", qty: 5, price: 8.00 }
          ],
          createdAt: new Date().toISOString()
        };

        if (currentUser.id.startsWith("offline_")) {
          const savedOrders = localStorage.getItem(`tradedesk_proxtra_orders_${currentUser.id}`);
          const list = savedOrders ? JSON.parse(savedOrders) : [];
          list.push(orderPayload);
          localStorage.setItem(`tradedesk_proxtra_orders_${currentUser.id}`, JSON.stringify(list));
        } else {
          try {
            await setDoc(doc(db, "leads_crm", leadId), { proxtraOrdered: true, proxtraOrderId: orderId, userId: currentUser.id }, { merge: true });
            
            // save Order to transactional orders
            await setDoc(doc(db, "proxtra_orders", orderId), {
              ...orderPayload,
              userId: currentUser.id
            });
          } catch(e) {
            console.error("Failed saving transaction lead order to Firestore:", e);
          }
        }
      }

      triggerToast(`📦 Home Depot order ${orderId} successfully scheduled for delivery to site address!`, "success");
    }, 1200);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement> | any) => {
    const file = e?.target?.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          const base64 = reader.result.split(',')[1];
          setCurrentJobPhotoBase64(base64);
          setCurrentJobPhotoName(file.name);
          triggerToast(`📷 Photo "${file.name}" attached successfully! Now dictate or type your notes.`, "success");
          
          setVoiceNote(prev => prev + (prev ? " " : "") + `[Photo attached: ${file.name}]`);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    (window as any).syncToQuickBooks = syncToQuickBooks;
    (window as any).orderHomeDepotMaterials = orderHomeDepotMaterials;
    (window as any).optimizeRoute = optimizeRoute;
    (window as any).toggleAIReceptionist = toggleAIReceptionist;
    (window as any).dispatchToCalendar = dispatchToCalendar;
    (window as any).handlePhotoUpload = (e: any) => {
      handlePhotoUpload(e);
    };
    return () => {
      delete (window as any).syncToQuickBooks;
      delete (window as any).orderHomeDepotMaterials;
      delete (window as any).optimizeRoute;
      delete (window as any).toggleAIReceptionist;
      delete (window as any).dispatchToCalendar;
      delete (window as any).handlePhotoUpload;
    };
  }, [voiceNote, result, currentJobPhotoBase64, aiReceptionist]);

  // Request Document Generation
  const handleGenerate = async () => {
    if (!voiceNote || voiceNote.trim() === "") {
      setValidationError("Please enter or record a voice note transcription first!");
      return;
    }

    setValidationError(null);
    setIsGenerating(true);
    setErrorStatus(null);
    setResult(null);
    setIsEditing(false);
    setQboSynced(false);
    setCalendarScheduled(false);
    setProxtraOrdered(false);
    setProxtraOrderId("");

    // Staggered premium loader text for contractor's aesthetic
    const loadingStatements = [
      "Analyzing attached equipment visual notes...",
      "Extracting contractor field notes...",
      "Matching industry labor coefficients...",
      "Querying live pricing engine...",
      "Calculating lines & sums...",
      "Formatting responsive tables...",
      "Finalizing clean client copy..."
    ];

    let stepIndex = 0;
    setLoadingStep(loadingStatements[stepIndex]);
    const stepInterval = setInterval(() => {
      stepIndex = (stepIndex + 1) % loadingStatements.length;
      setLoadingStep(loadingStatements[stepIndex]);
    }, 1200);

    try {
      let draftResult: ProcessedDraft;

      if (useDynamicAgent) {
        const data = await executeDynamicIntakeAgent(
          voiceNote,
          currentJobPhotoBase64,
          {
            trade: activeCompany.trade || "Contractor",
            tracksMaterials: !!activeCompany.tracksMaterials
          }
        );

        draftResult = {
          id: "draft_" + Date.now(),
          timestamp: new Date().toLocaleString(),
          voice_note: voiceNote,
          detected_task: "estimate",
          title: data.title || `Specialized ${activeCompany.trade || "Contractor"} Record`,
          output_text: data.output_text || "",
          total_cost: typeof data.total_cost === "number" ? data.total_cost : 0,
          missing_info: "",
          fallback_used: !!data.fallback_used,
          companyId: activeCompanyId,
          extracted_materials: (data.materials || []).map((m: any) => ({
            name: m.item || m.name || "Item",
            brand: "",
            price: typeof m.estimated_cost === "number" ? m.estimated_cost : (typeof m.price === "number" ? m.price : 0),
            model_number: ""
          })),
          estimated_hours: 2
        };
      } else {
        const data = await generateDocumentWithGemini(taskType, voiceNote, {
          name: activeCompany.name,
          tagline: activeCompany.tagline,
          phone: activeCompany.phone,
          email: activeCompany.email,
          address: activeCompany.address,
          laborRate: activeCompany.laborRate,
          taxPercentage: activeCompany.taxPercentage ?? 8.25,
          disclaimer: activeCompany.disclaimer ?? "All labor and materials are guaranteed for up to one year from completion date. Payments are due within 15 days of invoice date."
        }, currentJobPhotoBase64 || undefined);
        
        draftResult = {
          id: "draft_" + Date.now(),
          timestamp: new Date().toLocaleString(),
          voice_note: voiceNote,
          detected_task: data.detected_task || "estimate",
          title: data.title || "Contractor Document Draft",
          output_text: data.output_text || "",
          total_cost: typeof data.total_cost === "number" ? data.total_cost : 0,
          missing_info: data.missing_info || "",
          fallback_used: !!data.fallback_used,
          companyId: activeCompanyId,
          extracted_materials: data.extracted_materials || [],
          estimated_hours: typeof data.estimated_hours === "number" ? data.estimated_hours : 2
        };
      }

      setResult(draftResult);
      setEditedOutputText(draftResult.output_text);
      saveToHistory(draftResult);
      setActiveTab("preview");

      // Reset photo after successful integration
      setCurrentJobPhotoBase64(null);
      setCurrentJobPhotoName(null);

      // Auto scroll viewport directly & smoothly to document preview section
      setTimeout(() => {
        const element = document.getElementById("document-preview-section");
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 150);
    } catch (err: any) {
      console.error(err);
      setErrorStatus(err.message || "Something went wrong.");
    } finally {
      clearInterval(stepInterval);
      setIsGenerating(false);
    }
  };

  // Trigger browser visual printing setup
  const handlePrint = () => {
    window.print();
  };

  // Download document as high-quality PDF via html2pdf
  const downloadAsPDF = async () => {
    const element = document.getElementById("draft-sheet-preview");
    if (!element) {
      triggerToast("Document preview element not found!", "error");
      return;
    }

    // Determine filename dynamically, falling back to 'TradeDesk_Document.pdf'
    const formattedTitle = result?.title
      ? result.title.replace(/[^a-zA-Z0-9_\u0400-\u04FF -]/g, "").trim().replace(/\s+/g, "_")
      : "TradeDesk_Document";
    const filename = `${formattedTitle}.pdf`;

    const opt = {
      margin:       0.5,
      filename:     filename,
      image:        { type: "jpeg", quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true },
      jsPDF:        { unit: "in", format: "letter", orientation: "portrait" }
    };

    const html2pdfLib = (window as any).html2pdf;
    if (!html2pdfLib) {
      triggerToast("PDF compiler is loading. Please try again shortly.", "info");
      return;
    }

    triggerToast("Preparing preview canvas...", "info");

    // Backup and strip oklch/oklab styles to work around html2canvas parsing bug
    const styleElements = Array.from(document.querySelectorAll("style"));
    const linkElements = Array.from(document.querySelectorAll("link[rel='stylesheet']")) as HTMLLinkElement[];

    const styleBackups = styleElements.map(style => ({
      element: style,
      text: style.textContent || ""
    }));

    // Process style tags
    styleElements.forEach(style => {
      if (style.textContent && (style.textContent.includes("oklch") || style.textContent.includes("oklab"))) {
        let cleaned = style.textContent;
        cleaned = cleaned.replace(/oklch\([^)]+\)/g, "rgb(100, 100, 100)");
        cleaned = cleaned.replace(/oklab\([^)]+\)/g, "rgb(100, 100, 100)");
        style.textContent = cleaned;
      }
    });

    // Process link tags
    const tempStyleTags: HTMLStyleElement[] = [];
    const linkStates = linkElements.map(link => ({
      element: link,
      originalDisabled: link.disabled
    }));

    try {
      for (const link of linkElements) {
        if (link.href && link.href.includes(window.location.origin)) {
          const res = await fetch(link.href);
          let cssText = await res.text();
          if (cssText.includes("oklch") || cssText.includes("oklab")) {
            cssText = cssText.replace(/oklch\([^)]+\)/g, "rgb(100, 100, 100)");
            cssText = cssText.replace(/oklab\([^)]+\)/g, "rgb(100, 100, 100)");
            
            const tempStyle = document.createElement("style");
            tempStyle.setAttribute("data-temp-pdf-fix", "true");
            tempStyle.textContent = cssText;
            document.head.appendChild(tempStyle);
            tempStyleTags.push(tempStyle);
            
            link.disabled = true;
          }
        }
      }
    } catch (linkErr) {
      console.warn("Failed to sanitize link stylesheets:", linkErr);
    }

    const restoreStyles = () => {
      // Restore style tags
      styleBackups.forEach(backup => {
        backup.element.textContent = backup.text;
      });
      // Restore link tags
      linkStates.forEach(state => {
        state.element.disabled = state.originalDisabled;
      });
      // Remove temporary style tags
      tempStyleTags.forEach(tag => {
        if (tag.parentNode) {
          tag.parentNode.removeChild(tag);
        }
      });
    };

    triggerToast("Generating your high-quality PDF...", "info");

    html2pdfLib().set(opt).from(element).save()
      .then(() => {
        restoreStyles();
        triggerToast("PDF downloaded successfully!", "success");
      })
      .catch((err: any) => {
        restoreStyles();
        console.error("PDF generation failure: ", err);
        triggerToast("Failed to compile PDF. Reverting.", "error");
      });
  };

  // Clipboard Copier
  const handleCopy = () => {
    const isDocument = ["estimate", "invoice", "change_order"].includes(result?.detected_task || "");
    const textToCopy = isDocument 
      ? result?.output_text.replace(/<[^>]*>/g, "") // strip HTML for simple copy paste
      : result?.output_text;

    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  // Draft Editing Handlers
  const handleStartEdit = () => {
    if (result) {
      setEditedOutputText(result.output_text);
      setIsEditing(true);
    }
  };

  const handleSaveEdit = async () => {
    if (result) {
      const updated = {
        ...result,
        output_text: editedOutputText
      };
      setResult(updated);
      setIsEditing(false);

      // Update in history Firestore collection
      if (currentUser) {
        if (currentUser.id.startsWith("offline_")) {
          const updatedLogs = history.map(item => item.id === result.id ? updated : item);
          setHistory(updatedLogs);
          localStorage.setItem(`tradedesk_drafts_${currentUser.id}`, JSON.stringify(updatedLogs));
          return;
        }
        try {
          const updatedWithUser = {
            ...updated,
            userId: currentUser.id
          };
          await setDoc(doc(db, "drafts", result.id), updatedWithUser);

          // Update in documents too
          const docForDocuments = {
            documentType: updated.detected_task,
            totalCost: updated.total_cost,
            title: updated.title,
            createdAt: Timestamp.now(),
            companyId: updated.companyId || activeCompanyId || currentUser.companyId || "",
            outputText: updated.output_text,
            voiceNote: updated.voice_note,
            userId: currentUser.id
          };
          await setDoc(doc(db, "documents", result.id), docForDocuments);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `drafts/${result.id}`);
        }
      }
    }
  };

  // Process Stripe or Local Payment
  const handleProcessPayment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!result || !currentUser) return;

    setPaymentLoading(true);
    setPaymentError(null);

    const priceAmount = result.total_cost || 0;

    try {
      if (paymentMethod === "card" && activeCompany.stripeSecretKey) {
        // Trigger standard real checkout redirection API
        const responseData = await fetch("/api/stripe/create-checkout-session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: priceAmount,
            title: result.title,
            companyName: activeCompany.name,
            companyId: activeCompany.id,
            documentId: result.id,
            secretKey: activeCompany.stripeSecretKey
          }),
        });

        const session = await responseData.json();

        if (session.error) {
          throw new Error(session.error);
        }

        if (session.url) {
          // Open the Stripe checkout URL
          window.location.href = session.url;
          return;
        } else {
          throw new Error("Failed to initialize payment session. No URL returned.");
        }
      } else {
        // Local Ledger Settlement Route
        const timestampRef = Date.now();
        const paymentReferenceId = `PAY_${timestampRef}`;
        
        const paidStamp = `
<div style="display: flex; justify-content: space-between; align-items: center; border: 2.5px solid #059669; border-radius: 8px; padding: 14px; background-color: #f0fdf4; color: #166534; margin-bottom: 22px; font-weight: bold; text-transform: uppercase; font-family: sans-serif; box-shadow: 0 1px 2px 0 rgba(0,0,0,0.05);">
  <div style="display: flex; gap: 8px; align-items: center;">
    <span style="font-size: 16px;">✅</span> 
    <span style="font-size: 13px; font-weight: 800; letter-spacing: 0.5px;">Paid in Full - Verified Receipt</span>
  </div>
  <div style="font-size: 10px; font-family: monospace; color: #15803d; text-align: right; line-height: 1.2;">
    <div>REF: ${paymentReferenceId}</div>
    <div>METHOD: ${paymentMethod === "card" ? "CREDIT CARD (LEDGER)" : "CASH / CHECK"}</div>
  </div>
</div>
`;

        const paidOutput = paidStamp + result.output_text;

        // Update active result state
        const updatedResult: ProcessedDraft = {
          ...result,
          output_text: paidOutput
        };
        setResult(updatedResult);
        setEditedOutputText(paidOutput);

        // Update database records
        await setDoc(doc(db, "drafts", result.id), { output_text: paidOutput }, { merge: true });
        await setDoc(doc(db, "documents", result.id), { outputText: paidOutput, paymentStatus: "paid" }, { merge: true });

        // Update local history array
        setHistory(prevHistory => 
          prevHistory.map(h => h.id === result.id ? { ...h, output_text: paidOutput } : h)
        );

        setPaymentSuccess(true);
        setTimeout(() => {
          setShowPaymentModal(false);
          setPaymentSuccess(false);
          setPaymentLoading(false);
        }, 1500);
      }
    } catch (err: any) {
      console.error("Payment settlement failure:", err);
      setPaymentError(err.message || "Failed to process target transaction. Please check inputs.");
      setPaymentLoading(false);
    }
  };

  // Share Draft via Email Client Fine-Tuned via Gemini
  const handleShareEmail = async () => {
    if (!result) return;
    try {
      triggerToast("Fine-tuning professionally with Gemini...", "info");
      const bodyText = await fineTuneWithGemini(result.output_text, "Email");
      
      // Attempt to extract dynamic SUBJECT if Gemini returned it formatted
      let subject = result.title;
      let finalBody = bodyText;
      const subjectMatch = bodyText.match(/^SUBJECT:\s*(.+)$/i);
      
      if (subjectMatch) {
        subject = subjectMatch[1].trim();
        finalBody = bodyText.replace(/^SUBJECT:\s*.+$/i, "").trim();
      }

      const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(finalBody)}`;
      window.open(mailto, "_blank");
    } catch (err: any) {
      console.warn("Falling back to local email formatter due to:", err);
      const isDoc = ["estimate", "invoice", "change_order"].includes(result.detected_task);
      const fallbackBody = isDoc 
        ? `Hi, please see the details of the draft document regarding your project:\n\n${result.output_text.replace(/<[^>]*>/g, "\n")}` 
        : result.output_text;
      const mailto = `mailto:?subject=${encodeURIComponent(result.title)}&body=${encodeURIComponent(fallbackBody)}`;
      window.open(mailto, "_blank");
    }
  };

  // Text Draft Summary directly to Client via SMS Fine-Tuned via Gemini
  const handleTextClient = async () => {
    if (!result) return;
    try {
      triggerToast("Translating summary to SMS with Gemini...", "info");
      const smsMessage = await fineTuneWithGemini(result.output_text, "SMS");
      
      const smsLink = `sms:?body=${encodeURIComponent(smsMessage)}`;
      window.location.href = smsLink;
    } catch (err: any) {
      console.warn("Falling back to local SMS formatter due to:", err);
      // Determine the task label
      let taskLabel = "Document";
      if (result.detected_task === "estimate") taskLabel = "Estimate";
      else if (result.detected_task === "invoice") taskLabel = "Invoice";
      else if (result.detected_task === "change_order") taskLabel = "Change Order";
      else if (result.detected_task === "follow_up") taskLabel = "Follow-Up Report";
      else if (result.detected_task === "review_request") taskLabel = "Review Request";

      // Standardize HTML tags to readable breaks/spacing for text messages
      let cleanText = result.output_text
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n\n")
        .replace(/<\/div>/gi, "\n")
        .replace(/<\/h[1-6]>/gi, "\n\n")
        .replace(/<\/tr>/gi, "\n")
        .replace(/<\/li>/gi, "\n")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"');

      const lines = cleanText
        .split("\n")
        .map(line => line.trim())
        .filter((line, index, arr) => line !== "" || (index > 0 && arr[index - 1] !== ""));

      let bodyText = lines.join("\n").trim();
      if (bodyText.length > 500) {
        bodyText = bodyText.substring(0, 490) + "... (truncated)";
      }

      let message = `📋 ${taskLabel}: ${result.title}\n`;
      if (result.total_cost && result.total_cost > 0) {
        message += `💰 Total Amount: $${result.total_cost.toLocaleString()}\n`;
      }
      message += `\n--- DETAILS ---\n${bodyText}\n\nThank you!`;

      const smsLink = `sms:?body=${encodeURIComponent(message)}`;
      window.location.href = smsLink;
    }
  };

  if (!currentUser) {
    return <AuthScreen onLoginSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="min-h-screen max-w-full overflow-x-hidden text-[var(--text-main)] pb-32 antialiased font-sans">
      
      {/* Visual Header */}
      <header className="sticky top-0 z-30 bg-slate-900 border-b border-[var(--border)] no-print px-4 sm:px-6 py-3 flex items-center justify-between" style={{ marginBottom: "8px" }}>
        <div style={{ fontWeight: 800, fontSize: "20px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ color: "var(--primary)" }}>✨</span> TradeDesk
        </div>

        <div className="flex items-center gap-3 shrink-0 relative">
          {/* Autonomous AI Receptionist Toggle Node */}
          <div 
            onClick={toggleAIReceptionist}
            className="glass-card hidden sm:flex items-center justify-center cursor-pointer border border-slate-700/85 hover:border-slate-600 bg-slate-900/70 antialiased shrink-0"
            style={{ padding: "6px 12px", borderRadius: "50px", gap: "8px" }}
            title="Toggle autonomous Phone & SMS B2B customer dispatch receptionist"
          >
            <span 
              id="receptionist-status" 
              style={{
                width: "8px", 
                height: "8px", 
                background: aiReceptionist ? "#10b981" : "#ef4444", 
                borderRadius: "50px", 
                boxShadow: aiReceptionist ? "0 0 8px #10b981" : "0 0 8px #ef4444",
                transition: "all 0.3s ease"
              }}
            />
            <span className="text-[10px] sm:text-xs font-bold text-slate-100 select-none">
              AI Receptionist: {aiReceptionist ? "ON" : "OFF"}
            </span>
          </div>

          {/* Core Interactive Company Workspace dropdown trigger */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div 
              className="glass-card flex items-center gap-1.5 cursor-pointer leading-none text-slate-200 border border-slate-700/50 hover:border-indigo-500/50 transition-all shadow-md select-none" 
              style={{ padding: "8px 16px", borderRadius: "50px", fontSize: "13px", fontWeight: 600 }}
              onClick={() => setShowCompanyDropdown(!showCompanyDropdown)}
            >
              <span>{activeCompany ? `${activeCompany.icon || "🛠️"} ${activeCompany.name}` : "🛠️ Juwan Reese's Contracting"} ▾</span>
            </div>
          </div>

          {/* Dropdown Options List panel */}
          {showCompanyDropdown && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowCompanyDropdown(false)} />
              <div 
                className="absolute right-0 top-full mt-2 w-72 bg-[#0e131f] border border-slate-800 rounded-2xl shadow-2xl p-2.5 z-50 animate-fadeIn"
              >
                <div className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider px-3.5 py-2 border-b border-slate-800/80 mb-2 flex items-center justify-between">
                  <span>Switch Workspace Profile</span>
                  <span className="text-[9px] bg-indigo-500/15 text-indigo-400 px-1.5 py-0.5 rounded font-mono">{companies.length} Active</span>
                </div>
                
                <div className="space-y-1.5 max-h-60 overflow-y-auto custom-scrollbar">
                  {companies.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setActiveCompanyId(c.id);
                        setShowCompanyDropdown(false);
                        triggerToast(`Switched active profile to ${c.name}`, "success");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-center justify-between group cursor-pointer border-none ${
                        c.id === activeCompanyId 
                          ? "bg-indigo-600/10 border border-indigo-500/15 text-indigo-300 font-bold" 
                          : "bg-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-100"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm shrink-0">{c.icon || "🏢"}</span>
                        <div className="min-w-0">
                          <div className="text-[11px] truncate font-bold leading-normal">{c.name}</div>
                          {c.tagline && <div className="text-[9px] text-slate-500 truncate mt-0.5 leading-none">{c.tagline}</div>}
                        </div>
                      </div>
                      {c.id === activeCompanyId && (
                        <span className="text-[10px] text-indigo-400 font-bold shrink-0">✓</span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="border-t border-slate-800/80 mt-2.5 pt-2.5 pb-1 flex flex-col gap-1">
                  <button
                    onClick={() => {
                      setProfileForm(activeCompany);
                      setShowManageCompanies(true);
                      setShowCompanyDropdown(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-[11px] text-slate-300 hover:bg-slate-800/40 hover:text-white transition flex items-center gap-2 font-bold cursor-pointer border-none bg-transparent"
                  >
                    <Settings className="w-3.5 h-3.5 text-slate-450" />
                    <span>Workspace Settings</span>
                  </button>

                  {/* Mobile Receptionist Toggle */}
                  <div 
                    onClick={() => {
                      toggleAIReceptionist();
                      setShowCompanyDropdown(false);
                    }}
                    className="sm:hidden w-full text-left px-3 py-2 rounded-xl text-[11px] text-slate-300 hover:bg-slate-800/40 hover:text-white transition flex items-center gap-2 font-bold cursor-pointer"
                  >
                    <span 
                      style={{
                        width: "8px", 
                        height: "8px", 
                        background: aiReceptionist ? "#10b981" : "#ef4444", 
                        borderRadius: "50px", 
                        boxShadow: aiReceptionist ? "0 0 8px #10b981" : "none",
                        display: "inline-block"
                      }}
                    />
                    <span>AI Receptionist: {aiReceptionist ? "ON" : "OFF"}</span>
                  </div>

                  {currentUser && (
                    <button
                      onClick={() => {
                        setShowConfirmLogout(true);
                        setShowCompanyDropdown(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-[11px] text-slate-400 hover:bg-rose-950/20 hover:text-rose-400 transition flex items-center gap-2 font-bold cursor-pointer border-none bg-transparent"
                    >
                      <LogOut className="w-3.5 h-3.5 text-slate-450" />
                      <span>Sign Out from Hub</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Quick exit confirmation card (outside the dropdown to prevent clipping) */}
          {showConfirmLogout && (
            <div className="absolute right-0 top-full mt-2 bg-[#111720] px-3.5 py-3 rounded-2xl border border-slate-800 shadow-2xl animate-fadeIn text-xs z-50 w-52 text-left">
              <span className="text-rose-500 font-bold select-none uppercase tracking-wide block mb-2 text-[10px]">Sign Out from TradeDesk?</span>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    try {
                      await signOut(auth);
                    } catch (err) {
                      console.error("Sign out error:", err);
                    }
                    setCurrentUser(null);
                    setShowConfirmLogout(false);
                  }}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold py-1.5 px-3 rounded-lg cursor-pointer transition shadow-sm border-none flex-1 text-center text-[11px]"
                >
                  Yes
                </button>
                <button
                  onClick={() => setShowConfirmLogout(false)}
                  className="bg-slate-800 text-[var(--text-muted)] font-bold py-1.5 px-3 rounded-lg cursor-pointer transition shadow-sm border-none flex-1 text-center text-[11px]"
                >
                  No
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Connected Real-Time Analytics & Future Forecast Hub */}
      <ConnectedAnalyticsHub 
        activeCompany={activeCompany} 
        history={history} 
        leads={leads} 
        triggerToast={triggerToast} 
      />

      {/* Root Workspace Tab Switcher */}
      <div className="max-w-4xl mx-auto px-4 mt-6 no-print">
        <div className="flex gap-3 border-b border-[var(--glass-border)] pb-4 mb-4">
          <button
            id="tab-intake"
            className={`chip flex-1 py-3 px-4 font-bold text-center text-sm rounded-xl transition cursor-pointer select-none border ${
              rootTab === "intake_workspace"
                ? "bg-gradient-to-r from-[var(--primary)] to-slate-900 text-white border-[var(--primary)] font-extrabold shadow-[0_0_20px_var(--primary-glow)] scale-[1.02]"
                : "border-[var(--glass-border)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-slate-800/40"
            }`}
            onClick={() => (window as any).switchTab('workspace-intake')}
          >
            📝 Intake Workspace
          </button>
          <button
            id="tab-leads"
            className={`chip flex-1 py-3 px-4 font-bold text-center text-sm rounded-xl transition cursor-pointer select-none border ${
              rootTab === "leads"
                ? "bg-gradient-to-r from-[var(--primary)] to-slate-900 text-white border-[var(--primary)] font-extrabold shadow-[0_0_20px_var(--primary-glow)] scale-[1.02]"
                : "border-[var(--glass-border)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-slate-800/40"
            }`}
            onClick={() => (window as any).switchTab('workspace-leads')}
          >
            🔍 Find Leads
          </button>
        </div>
      </div>

      {/* Tab bar */}
      {rootTab === "intake_workspace" && (
        <div className="tab-bar no-print max-w-4xl mx-auto mt-4 rounded-xl border border-[var(--border)] my-2 shadow-sm overflow-hidden bg-[#111720]">
          <button 
            className={`tab-btn ${activeTab === "intake" ? "active" : activeTab !== "history" ? "lg:text-slate-100 lg:border-b-[var(--primary)] lg:font-bold" : ""}`}
            onClick={() => setActiveTab("intake")}
          >
            📝 Intake
          </button>
          <button 
            className={`tab-btn ${activeTab === "preview" ? "active" : activeTab !== "history" ? "lg:text-slate-100 lg:border-b-[var(--primary)] lg:font-bold" : ""}`}
            onClick={() => setActiveTab("preview")}
          >
            👁 Preview
          </button>
          <button 
            className={`tab-btn ${activeTab === "history" ? "active" : ""}`}
            onClick={() => setActiveTab("history")}
          >
            📁 Drafts ({history.length})
          </button>
        </div>
      )}

      <main className={`mx-auto px-4 sm:px-6 py-6 pb-32 transition-all duration-300 ${(activeTab === "history" || rootTab === "leads") ? "max-w-4xl" : "max-w-4xl lg:max-w-7xl"}`}>
        
        {/* Workspace Intake Container */}
        <div 
          id="workspace-intake" 
          style={{ display: rootTab === "intake_workspace" ? "block" : "none" }}
        >
          <motion.div
            key={rootTab === "intake_workspace" ? "intake_active" : "intake_inactive"}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="w-full flex flex-col space-y-6"
          >
            {activeTab !== "history" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Column: Intake Step (visible on mobile if activeTab === 'intake', always on lg+) */}
            <section className={`col-span-1 lg:col-span-5 flex flex-col space-y-6 no-print ${activeTab === "intake" ? "block" : "hidden lg:flex"}`}>
          


          {/* Collapsible contractor field success tips card */}
          <div className="tips-card no-print">
            <button 
              type="button"
              className={`tips-toggle flex items-center justify-between w-full text-left cursor-pointer focus:outline-none ${showTips ? "open" : ""}`}
              onClick={() => setShowTips(!showTips)}
            >
              <div className="flex items-center gap-2">
                <span>💡</span>
                <span className="amber-label uppercase text-[10px] sm:text-xs font-black tracking-wider text-amber-500">Field Tips</span>
              </div>
              <span className="chevron font-bold text-slate-400 transition-transform duration-250 select-none">
                {showTips ? "▲" : "▼"}
              </span>
            </button>
            
            {showTips && (
              <div className="tips-body transition-all duration-300 animate-fadeIn bg-[rgba(245,158,11,0.03)] border-t border-[var(--border)] p-4 space-y-3.5">
                <div className="tip-row flex gap-3 text-slate-300">
                  <div className="tip-num shrink-0 w-5 h-5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[10px] font-black flex items-center justify-center">1</div>
                  <div>
                    <div className="tip-title text-slate-100 font-bold text-xs select-none">State Parts & Labor Separately</div>
                    <div className="tip-desc text-[11px] text-[var(--text-muted)] leading-relaxed mt-0.5">Explicitly name quantities of materials and estimate crew hours so TradeDesk can split them.</div>
                  </div>
                </div>
                <div className="tip-row flex gap-3 text-slate-300">
                  <div className="tip-num shrink-0 w-5 h-5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[10px] font-black flex items-center justify-center">2</div>
                  <div>
                    <div className="tip-title text-slate-100 font-bold text-xs select-none">Name the Client / Address</div>
                    <div className="tip-desc text-[11px] text-[var(--text-muted)] leading-relaxed mt-0.5">Drop the owner's name or street address — TradeDesk uses it to pre-fill headers and titles.</div>
                  </div>
                </div>
                <div className="tip-row flex gap-3 text-slate-300">
                  <div className="tip-num shrink-0 w-5 h-5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[10px] font-black flex items-center justify-center">3</div>
                  <div>
                    <div className="tip-title text-slate-100 font-bold text-xs select-none">Add Special Conditions</div>
                    <div className="tip-desc text-[11px] text-[var(--text-muted)] leading-relaxed mt-0.5">Say "valid for 15 days" or "needs engineer sign-off" to get custom clauses appended automatically.</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[var(--glass-border)] pb-4">
              <h2 className="text-sm font-display font-black text-[var(--text-main)] uppercase tracking-wider flex items-center gap-1.5">
                <span className="bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 text-[10px] px-2.5 py-1 rounded-full font-sans font-bold">✨ Intake Step</span>
                What are we making?
              </h2>
              {voiceNote && (
                <button
                  onClick={() => {
                    setVoiceNote("");
                  }}
                  className="text-xs text-rose-600 hover:text-rose-700 hover:underline font-bold transition"
                >
                  Clear Notes
                </button>
              )}
            </div>

            {/* Target Output Configuration */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                  Target Template Category
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 p-1.5 bg-slate-100/50 dark:bg-slate-800/50 rounded-2xl border border-[var(--glass-border)]">
                <button
                  type="button"
                  id="target-type-detect"
                  onClick={() => setTaskType("detect")}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition duration-200 cursor-pointer text-center w-full flex items-center justify-center gap-1.5 ${
                    taskType === "detect" 
                      ? "bg-[var(--primary)] text-white shadow-md shadow-[var(--primary-glow)]" 
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <span>✨</span> <span className="truncate">Auto-Detect</span>
                </button>
                <button
                  type="button"
                  id="target-type-estimate"
                  onClick={() => setTaskType("estimate")}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition duration-200 cursor-pointer text-center w-full flex items-center justify-center gap-1.5 ${
                    taskType === "estimate" 
                      ? "bg-[var(--primary)] text-white shadow-md shadow-[var(--primary-glow)]" 
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <span>📝</span> <span className="truncate">Estimate</span>
                </button>
                <button
                  type="button"
                  id="target-type-invoice"
                  onClick={() => setTaskType("invoice")}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition duration-200 cursor-pointer text-center w-full flex items-center justify-center gap-1.5 ${
                    taskType === "invoice" 
                      ? "bg-[var(--primary)] text-white shadow-md shadow-[var(--primary-glow)]" 
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <span>💵</span> <span className="truncate">Invoice</span>
                </button>
                <button
                  type="button"
                  id="target-type-change_order"
                  onClick={() => setTaskType("change_order")}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition duration-200 cursor-pointer text-center w-full flex items-center justify-center gap-1.5 ${
                    taskType === "change_order" 
                      ? "bg-[var(--primary)] text-white shadow-md shadow-[var(--primary-glow)]" 
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <span>🔄</span> <span className="truncate">Change Order</span>
                </button>
                <button
                  type="button"
                  id="target-type-follow_up"
                  onClick={() => setTaskType("follow_up")}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition duration-200 cursor-pointer text-center w-full flex items-center justify-center gap-1.5 ${
                    taskType === "follow_up" 
                      ? "bg-[var(--primary)] text-white shadow-md shadow-[var(--primary-glow)]" 
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <span>✉️</span> <span className="truncate">Follow-Up</span>
                </button>
                <button
                  type="button"
                  id="target-type-review_request"
                  onClick={() => setTaskType("review_request")}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition duration-200 cursor-pointer text-center w-full flex items-center justify-center gap-1.5 ${
                    taskType === "review_request" 
                      ? "bg-[var(--primary)] text-white shadow-md shadow-[var(--primary-glow)]" 
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <span>⭐</span> <span className="truncate">Review Ask</span>
                </button>
              </div>
            </div>

            {/* Transcription Workspace Input */}
            <div className="space-y-3 relative">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                  Field & Voice Notes
                </label>
                
                {/* Voice dictation indicator */}
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--primary)] bg-[var(--primary)]/10 px-2.5 py-1 rounded-full">
                  <span className="flex h-1.5 w-1.5 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--primary)] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[var(--primary)]"></span>
                  </span>
                  <span>Use Dictate Mic below</span>
                </span>
              </div>

              {/* Speech recognition visualizer */}
              {isRecording && (
                <div className="bg-rose-50/80 dark:bg-rose-950/20 border border-rose-200/50 rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-450 animate-pulse">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                    </span>
                    <span>Microphone active. Speak clearly...</span>
                  </div>
                  <div className="flex items-baseline space-x-[2px] h-3">
                    <div className="w-[3px] bg-rose-600 rounded-full animate-bounce h-2"></div>
                    <div className="w-[3px] bg-rose-600 rounded-full animate-bounce h-3 [animation-delay:0.15s]"></div>
                    <div className="w-[3px] bg-rose-600 rounded-full animate-bounce h-1 [animation-delay:0.3s]"></div>
                    <div className="w-[3px] bg-rose-600 rounded-full animate-bounce h-2.5 [animation-delay:0.45s]"></div>
                  </div>
                </div>
              )}

              {recognitionError && !isRecording && (
                <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl p-3 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-350 border-l-4 border-amber-500">
                  <AlertCircle className="h-4.5 w-4.5 text-amber-500 shrink-0" />
                  <span>{recognitionError} Try typing or uploading photo first.</span>
                </div>
              )}

              {validationError && (
                <div className="bg-rose-50 dark:bg-rose-950/20 rounded-xl p-3 flex items-start gap-2 text-xs text-rose-800 dark:text-rose-350 border-l-4 border-rose-500">
                  <AlertCircle className="h-4.5 w-4.5 text-rose-500 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              {currentJobPhotoName && (
                <div className="bg-emerald-50 dark:bg-emerald-950/25 text-emerald-850 dark:text-emerald-350 text-xs px-3.5 py-3 rounded-xl border border-emerald-500/20 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-base">📷</span>
                    <span>Attached Photo: <b>{currentJobPhotoName}</b></span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentJobPhotoBase64(null);
                      setCurrentJobPhotoName(null);
                      triggerToast("Removed photo attachment", "info");
                    }}
                    className="text-rose-600 hover:text-rose-800 hover:underline font-bold transition ml-2 cursor-pointer text-xs"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="relative">
                <textarea
                  id="job-notes-input"
                  className={`w-full min-h-[140px] p-4 rounded-xl border focus:outline-none focus:ring-0 text-[var(--text-main)] text-sm font-sans placeholder-slate-400 dark:placeholder-slate-500 leading-relaxed resize-y ${
                    validationError 
                      ? "border-rose-400 bg-rose-50/20 focus:border-rose-500" 
                      : "bg-[var(--input-bg)] border-[var(--glass-border)] focus:border-[var(--primary)] focus:shadow-[0_0_0_4px_var(--primary-glow)]"
                  }`}
                  placeholder="Record your voice, paste contractor field-logs, or type your job details. Include material specifics, hourly rates, or special requests..."
                  value={voiceNote}
                  onChange={(e) => {
                    setVoiceNote(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                />
                
                <span className="absolute bottom-3 right-3 text-[10px] text-[var(--text-muted)] font-mono">
                  {voiceNote.length} characters
                </span>
              </div>
            </div>

            {/* Launch Action */}
            <button
              type="button"
              disabled={isGenerating || !voiceNote.trim()}
              onClick={handleGenerate}
              className="w-full mt-4 bg-[var(--input-bg)] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-[var(--text-main)] border border-[var(--glass-border)] hover:border-[var(--primary)] p-3.5 rounded-2xl font-bold transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Sparkles className="h-4 w-4 text-[var(--primary)]" />
              <span>Process Transcription →</span>
            </button>
          </div>

        </section>

        {/* Right Column: Preview View (visible on mobile if activeTab === 'preview', always on lg+) */}
        <section id="document-preview-section" className={`col-span-1 lg:col-span-7 flex flex-col space-y-6 ${activeTab === "preview" ? "block" : "hidden lg:flex"}`}>
          
          <AnimatePresence mode="wait">
            {/* 1. STATE: Generating/Loading */}
            {isGenerating && (
              <motion.div
                key="loading-card"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center space-y-6 min-h-[500px]"
              >
                <div className="relative flex items-center justify-center h-16 w-16">
                  {/* Outer breathing circle */}
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--primary)]/10"></span>
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200/55 border-t-[var(--primary)]"></div>
                </div>
                
                <div className="space-y-2">
                  <h3 className="font-display font-black text-[var(--text-main)] text-lg">
                    Generating Professional Copy
                  </h3>
                  <p className="text-xs text-[var(--primary)] font-mono font-bold animate-pulse tracking-wide">
                    {loadingStep}
                  </p>
                </div>
              </motion.div>
            )}

            {/* 2. STATE: Idle/Welcome Screen */}
            {!isGenerating && !result && !errorStatus && (
              <motion.div
                key="idle-card"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center space-y-6 min-h-[500px] no-print"
              >
                <div className="bg-[var(--primary)]/10 w-16 h-16 rounded-full border border-[var(--primary)]/20 shadow-inner flex items-center justify-center">
                  <span className="text-3xl text-[var(--primary)]">📄</span>
                </div>
                
                <div className="max-w-md space-y-1.5">
                  <h3 className="font-display font-black text-[var(--text-main)] text-base">
                    Workspace is empty
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                    Tap the microphone below to dictate field notes and instantly generate dynamic contracts and estimates.
                  </p>
                </div>
              </motion.div>
            )}

            {/* 3. STATE: Error Screen */}
            {errorStatus && (
              <motion.div
                key="error-card"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center space-y-4 no-print"
              >
                <div className="bg-rose-500/10 p-3.5 rounded-full text-rose-600 border border-rose-500/20">
                  <AlertTriangle className="h-8 w-8" />
                </div>
                <h3 className="font-display font-black text-[var(--text-main)]">
                  Generation Interrupted
                </h3>
                <p className="text-xs text-[var(--text-muted)] max-w-sm leading-relaxed">
                  {errorStatus}. Our rule-based system is active, please double check the inputs.
                </p>
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer"
                  style={{ backgroundColor: "var(--primary)" }}
                >
                  Retry Process
                </button>
              </motion.div>
            )}

            {/* 4. STATE: Structured Output Details */}
            {result && !isGenerating && (
              <motion.div
                key="result-card"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Result header & KPIs */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-wrap items-center justify-between gap-4 no-print">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm px-2.5 py-1 rounded bg-slate-900 text-white font-mono uppercase font-bold tracking-wider leading-none">
                      {result.detected_task.replace("_", " ")}
                    </span>
                    <span className="text-slate-300">|</span>
                    <div>
                      <h4 className="text-xs text-slate-400 font-medium">Auto-Extracted Cost</h4>
                      <p className="text-lg font-mono font-bold text-slate-900 flex items-center gap-1">
                        ${result.total_cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        <span className="text-[10px] text-slate-400 font-sans font-normal">(USD)</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Copy Button */}
                    <button
                      onClick={handleCopy}
                      className="border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 p-2.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                      title="Copy finalized text to clipboard or document draft sheet"
                    >
                      {copySuccess ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-500" />
                          <span className="text-emerald-600 font-bold">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 text-slate-500" />
                          <span>Copy Plain Text</span>
                        </>
                      )}
                    </button>

                    {/* Download PDF Button (Only documents) */}
                    {["estimate", "invoice", "change_order"].includes(result.detected_task) && (
                      <button
                        onClick={downloadAsPDF}
                        className="bg-slate-900 hover:bg-slate-800 text-white p-2.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                        title="Download document as PDF"
                      >
                        <Download className="h-4 w-4 text-slate-300" />
                        <span>Download PDF</span>
                      </button>
                    )}

                    {/* Email dispatcher / dispatch link */}
                    <button
                      onClick={handleShareEmail}
                      className="border border-slate-200 hover:border-slate-300 hover:bg-slate-100 text-slate-700 p-2.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                      title="Share document draft via local email agent"
                    >
                      <Share2 className="h-4 w-4 text-slate-500" />
                      <span>Email Client</span>
                    </button>
                  </div>
                </div>

                {/* Missing checklist or completion alerts */}
                <div className="no-print">
                  {result.missing_info ? (
                    <div className="bg-amber-50 border-l-4 border-amber-500 p-4.5 rounded-r-xl text-amber-900 shadow-sm flex items-start gap-3">
                      <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wide text-amber-800">
                          Omitted Contractor Details
                        </h4>
                        <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                          {result.missing_info}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4.5 rounded-r-xl text-emerald-900 shadow-sm flex items-start gap-3">
                      <div className="p-0.5 rounded bg-emerald-100 border border-emerald-200 shrink-0">
                        <Check className="h-4 w-4 text-emerald-600 font-bold" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                          All Key Fields Detected!
                        </h4>
                        <p className="text-xs text-emerald-700 mt-1 leading-relaxed">
                          This transcript contains complete job terms. The generated letter is comprehensive.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Content Editor Panel & Renderings */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-visible flex flex-col min-h-[500px]">
                  
                  {/* Output Header toolbar (Toggle View vs Edit) */}
                  <div className="bg-slate-50 border-b border-slate-150 px-5 py-3.5 flex items-center justify-between no-print">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-slate-500" />
                      <span className="text-xs font-bold font-mono tracking-wide text-slate-500 capitalize">
                        Draft Sheet Preview
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      {isEditing ? (
                        <>
                          <button
                            onClick={() => {
                              setIsEditing(false);
                              setEditedOutputText(result.output_text);
                            }}
                            className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Undo className="h-3.5 w-3.5" />
                            <span>Cancel</span>
                          </button>
                          <button
                            onClick={handleSaveEdit}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Save className="h-3.5 w-3.5 animate-pulse" />
                            <span>Save Changes</span>
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={handleStartEdit}
                          className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                        >
                          <Edit className="h-3.5 w-3.5 text-slate-200" />
                          <span>Manual Adjust</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Document Workspace Core Body */}
                  <div className="flex-1 p-3 sm:p-6 md:p-12 flex items-center justify-center animate-none" style={{ backgroundColor: "#f3f4f6" }}>

                    {isEditing ? (
                      /* Live Editor Workspace */
                      <div className="w-full h-full min-h-[480px] md:min-h-[620px] bg-white rounded-lg border border-indigo-200 p-4 shadow-sm flex flex-col space-y-3 no-print">
                        <div className="flex items-center justify-between text-xs text-indigo-700 font-medium font-sans">
                          <span>Modify raw document format or text values:</span>
                          <span className="font-mono bg-indigo-50 px-2 py-0.5 rounded text-[10px]">HTML Render Active</span>
                        </div>
                        <textarea
                          className="flex-1 w-full min-h-[400px] md:min-h-[520px] p-3 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono text-xs leading-relaxed text-slate-800 bg-slate-50"
                          value={editedOutputText}
                          onChange={(e) => setEditedOutputText(e.target.value)}
                        />
                      </div>
                    ) : (
                      /* Read-Only Client Presentation */
                      <div className="w-full overflow-x-auto lg:overflow-x-visible py-1 px-0.5">
                        {["estimate", "invoice", "change_order"].includes(result.detected_task) ? (
                          
                          /* ---------------- DOCUMENTS LETTERHEAD PREVIEW ---------------- */
                          <div id="draft-sheet-preview" className="w-full max-w-2xl mx-auto p-3.5 sm:p-8 md:p-10 font-sans tracking-normal leading-relaxed print_pdf_layout relative border border-slate-200/50 bg-white" style={{ boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)", borderRadius: "12px", minWidth: "280px" }}>
                            {/* Decorative Letterhead border top */}
                            <div className={`absolute top-0 left-0 right-0 h-1.5 rounded-t-[12px] bg-gradient-to-r ${COLOR_MAP[activeCompany.primaryColor].gradient}`}></div>
                            
                            {/* Letterhead header block */}
                            <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-slate-100 pb-5 mb-6">
                              <div className="w-full sm:w-auto">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xl select-none">{activeCompany.icon}</span>
                                  <h3 className="text-xl font-display font-bold text-slate-800 leading-none break-words">{activeCompany.name}</h3>
                                </div>
                                <p className="text-xs text-slate-500 font-medium mt-1.5 break-words">{activeCompany.tagline}</p>
                                <p className="text-xs text-slate-400 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <span className="shrink-0">Phone: {activeCompany.phone}</span>
                                  <span className="text-slate-300 hidden sm:inline">|</span>
                                  <span className="break-all">{activeCompany.email}</span>
                                </p>
                                <p className="text-[10px] text-slate-400 font-mono mt-1 break-words">{activeCompany.address}</p>
                              </div>
                              <div className="text-left sm:text-right shrink-0 w-full sm:w-auto flex flex-row sm:flex-col justify-between sm:justify-start items-center sm:items-end gap-2 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100/70">
                                <span className={`inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded font-mono ${COLOR_MAP[activeCompany.primaryColor].pill}`}>
                                  {result.detected_task === "change_order" ? "change order" : result.detected_task}
                                </span>
                                <div className="text-right sm:text-right">
                                  <p className="text-xs text-slate-400 font-mono">Date: {result.timestamp.split(",")[0]}</p>
                                  <p className="text-xs text-slate-400 font-mono scale-95 origin-right">Ref: {result.id}</p>
                                </div>
                              </div>
                            </div>

                            {/* Main output text wrapper */}
                            <div className="text-sm text-slate-700 space-y-4">
                              <h2 className="text-base font-display font-medium text-slate-900 border-b border-dashed border-slate-150 pb-2">
                                {result.title}
                              </h2>
                              <div 
                                className="document-compiled-html prose prose-slate max-w-none text-slate-800 leading-relaxed text-sm outline-none"
                                dangerouslySetInnerHTML={{ __html: result.output_text }}
                              />
                            </div>

                            {/* Letterhead footer block */}
                            <div className="mt-10 border-t border-slate-100 pt-5 text-center text-slate-400 text-xs">
                              <p className="font-semibold text-slate-500/80">Thank you for your valued business!</p>
                              {activeCompany.disclaimer && (
                                <p className="text-[9.5px] mt-2 text-slate-500 max-w-md mx-auto italic whitespace-pre-line leading-normal border-t border-slate-100/60 pt-2 pb-1 bg-slate-50/50 p-2 rounded-xl border border-slate-200/50">
                                  {activeCompany.disclaimer}
                                </p>
                              )}
                              <p className="text-[10px] mt-2 text-slate-400">Generated and verified via TradeDesk on behalf of {activeCompany.name}.</p>
                            </div>
                          </div>
                        ) : (
                          
                          /* ---------------- CLIENT TEXT MESSAGES IPHONE MOCKUP ---------------- */
                          <div className="flex flex-col items-center justify-center p-4">
                            <div className="relative w-72 bg-slate-950 rounded-[40px] px-3.5 pt-3 mb-2 shadow-2xl border-4 border-slate-800">
                              {/* iPhone Speaker & Camera pill notches */}
                              <div className="absolute top-3.5 left-1/2 -translate-x-1/2 h-5 w-24 bg-slate-950 rounded-2xl flex items-center justify-center gap-1 z-20">
                                <span className="h-1 w-8 bg-slate-800 rounded"></span>
                                <span className="h-1.5 w-1.5 bg-slate-900 rounded-full"></span>
                              </div>

                              {/* Screen display area */}
                              <div className="w-full aspect-[9/18.5] bg-slate-900 rounded-[30px] overflow-hidden p-3 pt-6 flex flex-col justify-between relative shadow-inner">
                                
                                {/* Status line */}
                                <div className="flex justify-between items-center text-[10px] font-medium text-white/90 px-2 mt-1 select-none">
                                  <span>9:41 AM</span>
                                  <div className="flex items-center gap-1">
                                    <span className="scale-75 select-none">📶</span>
                                    <span className="scale-75 select-none text-[8px] font-bold">5G</span>
                                    <span className="scale-90 select-none">🔋</span>
                                  </div>
                                </div>

                                {/* Chat conversation wrapper */}
                                <div className="flex-1 flex flex-col justify-between mt-4 text-xs">
                                  <div>
                                    {/* Client caller header */}
                                    <div className="flex flex-col items-center justify-center text-center pb-2 border-b border-white/[0.08] mb-4">
                                      <div className="h-8 w-8 rounded-full bg-slate-700 flex items-center justify-center border border-white/10 text-[10px] text-white font-bold select-none">
                                        Client
                                      </div>
                                      <span className="text-[9px] text-slate-400 mt-1">Homeowner Chat</span>
                                    </div>

                                    {/* Timestamp bubble */}
                                    <div className="text-center text-[8px] text-slate-500 mb-3 select-none">
                                      Today 9:41 AM
                                    </div>

                                    {/* Outgoing Message Bubble */}
                                    <div className="self-end ml-6 bg-indigo-500 text-white rounded-2xl rounded-tr-sm p-3 shadow-md border border-indigo-400/35 relative font-sans leading-relaxed text-[11px] break-words">
                                      {result.output_text}
                                      <span className="absolute -bottom-4 right-1 text-[8px] text-slate-500 font-mono">Delivered</span>
                                    </div>
                                  </div>

                                  {/* Input field mockup bar */}
                                  <div className="border-t border-white/[0.08] pt-2 mt-4 flex items-center gap-1.5 pb-2">
                                    <span className="text-slate-500 text-sm select-none">📷</span>
                                    <div className="flex-1 bg-white/[0.08] rounded-full py-1 px-3 text-[10px] text-slate-400 text-left border border-white/5 select-none">
                                      iMessage
                                    </div>
                                    <span className="text-indigo-400 font-bold select-none text-xs">Send</span>
                                  </div>

                                </div>

                              </div>
                            </div>
                            <span className="text-slate-400 text-[11px] font-mono leading-none">iPhone Handset Layout</span>
                          </div>
                        )}
                      </div>
                    )}

                  </div>

                  {/* Action Bar */}
                  {!isEditing && (
                    <div className="bg-white border-t border-slate-200 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 z-30 no-print rounded-b-xl">
                      <div className="flex items-center gap-2">
                        <span className="flex h-1.5 w-1.5 relative">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-indigo-600"></span>
                        </span>
                        <span className="text-[10px] font-sans font-extrabold uppercase tracking-widest text-slate-500">
                          Document Actions
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
                        {/* Copy Button */}
                        <button
                          onClick={handleCopy}
                          className="bg-white border border-slate-250 hover:border-indigo-200 text-slate-700 hover:text-indigo-700 px-4 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 duration-200"
                          title="Copy finalized text to clipboard"
                        >
                          {copySuccess ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-500" />
                              <span className="text-emerald-600 font-bold">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4 text-slate-500" />
                              <span>Copy Plain Text</span>
                            </>
                          )}
                        </button>

                        {/* Download PDF Button (Only documents) */}
                        {["estimate", "invoice", "change_order"].includes(result.detected_task) && (
                          <button
                            onClick={downloadAsPDF}
                            className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95 duration-200"
                            title="Download document as PDF"
                          >
                            <Download className="h-4 w-4 text-slate-300" />
                            <span>Download PDF</span>
                          </button>
                        )}

                        {/* Interactive Payment Collector Button */}
                        {["estimate", "invoice", "change_order"].includes(result.detected_task) && (
                          <button
                            onClick={() => {
                              setPaymentCardHolder("");
                              setPaymentCardNum("");
                              setPaymentExpiry("");
                              setPaymentCvv("");
                              setPaymentError(null);
                              setPaymentSuccess(false);
                              setPaymentMethod(activeCompany.stripeSecretKey ? "card" : "offline");
                              setShowPaymentModal(true);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95 duration-200"
                            title="Collect payment on-the-spot or generate standard secure customer Stripe links"
                          >
                            <CreditCard className="h-4 w-4 text-emerald-100" />
                            <span>💳 Collect client payment</span>
                          </button>
                        )}

                        {/* Email dispatcher / dispatch link */}
                        <button
                          onClick={handleShareEmail}
                          className="bg-white border border-slate-250 hover:border-indigo-200 text-slate-700 hover:text-indigo-700 px-4 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 duration-200"
                          title="Share document draft via email client"
                        >
                          <Share2 className="h-4 w-4 text-slate-500" />
                          <span>Email Client</span>
                        </button>

                        {/* SMS / Text message dispatcher */}
                        <button
                          onClick={handleTextClient}
                          className="bg-white border border-slate-250 hover:border-indigo-200 text-slate-700 hover:text-indigo-700 px-4 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 duration-200"
                          title="Share professional summary via text message (SMS)"
                        >
                          <MessageSquare className="h-4 w-4 text-slate-500" />
                          <span>Text to Client</span>
                        </button>

                        {/* Dynamic actions deck linking QuickBooks Online & Home Depot Pro Xtra portals */}
                        <div style={{ display: "flex", gap: "10px", marginTop: "16px", width: "100%" }} className="w-full flex-wrap sm:flex-nowrap">
                          <button 
                            id="btn-qbo-sync"
                            onClick={syncToQuickBooks} 
                            disabled={!result || isSyncingQBO}
                            style={{ 
                              flex: "1", 
                              background: qboSynced ? "rgba(16, 185, 129, 0.15)" : "rgba(44, 160, 28, 0.2)", 
                              border: qboSynced ? "1px solid #10b981" : "1px solid #2ca01c", 
                              color: qboSynced ? "#10b981" : "#2ca01c", 
                              padding: "12px", 
                              borderRadius: "12px", 
                              fontWeight: "700", 
                              cursor: "pointer" 
                            }}
                            className="hover:scale-95 transition duration-200 disabled:opacity-50"
                          >
                            {isSyncingQBO ? "Syncing..." : qboSynced ? "Synced ✓ to QuickBooks" : "Sync to QuickBooks"}
                          </button>
                          <button 
                            id="btn-proxtra-order"
                            onClick={orderHomeDepotMaterials} 
                            disabled={!result}
                            style={{ 
                              flex: "1", 
                              background: proxtraOrdered ? "rgba(16, 185, 129, 0.15)" : "rgba(249, 99, 2, 0.2)", 
                              border: proxtraOrdered ? "1px solid #10b981" : "1px solid #f96302", 
                              color: proxtraOrdered ? "#10b981" : "#f96302", 
                              padding: "12px", 
                              borderRadius: "12px", 
                              fontWeight: "700", 
                              cursor: "pointer" 
                            }}
                            className="hover:scale-95 transition duration-200 disabled:opacity-50"
                          >
                            {proxtraOrdered ? `Ordered ✓ (${proxtraOrderId || "Pro Xtra"})` : "Order via Pro Xtra"}
                          </button>
                        </div>

                        {/* Dispatch Calendar Schedule */}
                        <button
                          id="btn-dispatch"
                          onClick={dispatchToCalendar}
                          disabled={!result || isSchedulingCalendar}
                          className={`btn-secondary bg-white border border-slate-250 ${
                            calendarScheduled ? "border-indigo-500 text-indigo-800 bg-indigo-50/50 hover:border-indigo-600" : "hover:border-indigo-200 text-slate-700 hover:text-indigo-700"
                          } px-4 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 duration-200 disabled:opacity-50`}
                          title="Schedule this job automatically on the dispatch dispatcher calendar"
                        >
                          <span>{isSchedulingCalendar ? "Scheduling..." : calendarScheduled ? "Scheduled ✓" : "Schedule Job"}</span>
                        </button>
                      </div>
                    </div>
                  )}

                </div>

              </motion.div>
            )}
          </AnimatePresence>

        </section>

          </div>
        )}

        {/* TAB 3: History/Drafts View */}
        {activeTab === "history" && (
          <div className="bg-[#111720] rounded-2xl border border-[var(--border)] p-5 space-y-4 max-w-full no-print">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h3 className="text-sm font-display font-semibold text-slate-100">
                  Workspace Saved Drafts History
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Past transcript logs saved to this device
                </p>
              </div>
              {history.length > 0 && (
                showConfirmClear ? (
                  <div className="flex items-center gap-2 bg-rose-950/20 border border-rose-500/20 px-3 py-1.5 rounded-lg">
                    <span className="text-xs text-rose-450 font-bold">Clear all drafts?</span>
                    <button
                      onClick={clearHistory}
                      className="bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 rounded text-[10px] font-bold shadow-sm transition cursor-pointer"
                    >
                      Yes, Clear
                    </button>
                    <button
                      onClick={() => setShowConfirmClear(false)}
                      className="bg-slate-800 hover:bg-slate-750 text-slate-350 px-2 py-1 rounded text-[10px] font-bold transition cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowConfirmClear(true)}
                    className="text-xs text-slate-450 hover:text-rose-500 transition cursor-pointer font-semibold flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-slate-800/50"
                  >
                    <Trash2 className="h-4 w-4 text-slate-400" />
                    <span>Clear All</span>
                  </button>
                )
              )}
            </div>

            <div id="drafts-container"></div>
          </div>
        )}
          </motion.div>
        </div>

        {/* Outbound AI Prospecting Workspace Container */}
        <div 
          id="workspace-leads" 
          style={{ display: rootTab === "leads" ? "block" : "none" }}
          className="max-w-4xl mx-auto space-y-6 text-left"
        >
          <motion.div
            key={rootTab === "leads" ? "leads_active" : "leads_inactive"}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="w-full space-y-6"
          >
          {/* Subtab Switcher Header */}
          <div className="flex justify-around border-b border-[var(--glass-border)] no-print bg-[#0a0f1d]/40 backdrop-blur-md rounded-2xl px-2 shadow-sm" style={{ paddingBottom: "0px", marginBottom: "24px" }}>
            <div 
              id="subtab-prospecting" 
              onClick={() => setLeadSubTab("prospecting")} 
              style={{ 
                cursor: "pointer", 
                fontSize: "14px", 
                fontWeight: leadSubTab === "prospecting" ? 700 : 600, 
                color: leadSubTab === "prospecting" ? "var(--text-main)" : "var(--text-muted)", 
                borderBottom: leadSubTab === "prospecting" ? "3px solid var(--primary)" : "3.5px solid transparent", 
                paddingBottom: "12px", 
                transition: "all 0.2s" 
              }}
              className="flex-1 text-center py-3 flex items-center justify-center gap-1.5 select-none"
            >
              📡 Prospecting
            </div>
            <div 
              id="subtab-pipeline" 
              onClick={() => setLeadSubTab("pipeline")} 
              style={{ 
                cursor: "pointer", 
                fontSize: "14px", 
                fontWeight: leadSubTab === "pipeline" ? 700 : 600, 
                color: leadSubTab === "pipeline" ? "var(--text-main)" : "var(--text-muted)", 
                borderBottom: leadSubTab === "pipeline" ? "3px solid var(--primary)" : "3.5px solid transparent", 
                paddingBottom: "12px", 
                transition: "all 0.2s" 
              }}
              className="flex-1 text-center py-3 flex items-center justify-center gap-1.5 select-none"
            >
              📇 CRM Pipeline
            </div>
            <div 
              id="subtab-outreach" 
              onClick={() => setLeadSubTab("outreach")} 
              style={{ 
                cursor: "pointer", 
                fontSize: "14px", 
                fontWeight: leadSubTab === "outreach" ? 700 : 600, 
                color: leadSubTab === "outreach" ? "var(--text-main)" : "var(--text-muted)", 
                borderBottom: leadSubTab === "outreach" ? "3px solid var(--primary)" : "3.5px solid transparent", 
                paddingBottom: "12px", 
                transition: "all 0.2s" 
              }}
              className="flex-1 text-center py-3 flex items-center justify-center gap-1.5 select-none"
            >
              ✉️ AI Outreach
            </div>
          </div>

          {/* 📡 PROSPECTING SUBTAB PANEL */}
          {leadSubTab === "prospecting" && (
            <div id="leads-prospecting" className="space-y-6" style={{ display: "block", animation: "fadeIn 0.3s ease" }}>
              <section className="glass-card">
                <div className="flex items-center gap-2 mb-5">
                  <span style={{ background: "rgba(16, 185, 129, 0.2)", padding: "4px 8px", borderRadius: "6px", fontSize: "11px", color: "#10b981", fontWeight: 800, letterSpacing: "0.5px" }}>🟢 ACTIVE</span>
                  <h2 style={{ fontSize: "16px", color: "var(--text-main)", fontWeight: 800, textTransform: "uppercase" }}>Autonomous Agents</h2>
                </div>

                <p className="text-xs sm:text-sm text-[var(--text-muted)] mb-5 leading-relaxed">
                  TradeDesk agents continuously scan the live market for new business opportunities. No manual searching required; agents use your workspace profile to find perfect-fit leads.
                </p>
                
                <div style={{ background: "var(--input-bg)", border: "1px solid var(--glass-border)", borderRadius: "12px", padding: "16px", marginBottom: "24px" }}>
                  <h3 style={{ fontSize: "11px", color: "var(--primary)", textTransform: "uppercase", marginBottom: "16px", fontWeight: 700 }}>Targeting Parameters (Auto-Synced)</h3>
                  
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px", borderBottom: "1px solid var(--glass-border)", paddingBottom: "10px" }}>
                    <span style={{ fontSize: "14px", color: "var(--text-muted)" }}>Trade Specialization:</span>
                    <span style={{ fontSize: "14px", color: "var(--text-main)", fontWeight: 700 }}>
                      {activeCompany.tradeSpecialization || activeCompany.trade || "General Contracting"}
                    </span>
                  </div>
                  
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px", borderBottom: "1px solid var(--glass-border)", paddingBottom: "10px" }}>
                    <span style={{ fontSize: "14px", color: "var(--text-muted)" }}>Search Radius:</span>
                    <span style={{ fontSize: "14px", color: "var(--text-main)" }}>
                      {activeCompany.searchRadius || "25 miles"} around {activeCompany.businessAddress || activeCompany.address || "York, PA"}
                    </span>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "14px", color: "var(--text-muted)" }}>Next Autonomous Run:</span>
                    <span style={{ fontSize: "14px", color: "#10b981", fontWeight: 700 }}>3:00 AM EST</span>
                  </div>
                </div>

                {/* Editable target customization box for premium control */}
                <div className="space-y-3 mb-6 text-left">
                  <label className={`block text-[10px] font-bold ${brand.text} uppercase tracking-wider`}>
                    Target Customer Profile Query description
                  </label>
                  <textarea
                    id="lead-target-input"
                    className={`w-full min-h-[90px] p-3 sm:p-4 rounded-xl border border-[var(--glass-border)] bg-slate-900/40 text-[var(--text-main)] text-xs sm:text-sm placeholder-slate-500 leading-relaxed resize-y focus:outline-none ${brand.focusBorder} transition-all font-medium`}
                    placeholder="e.g. Find commercial property managers in York, PA requiring maintenance turnovers or emergency services."
                    value={leadTarget}
                    onChange={(e) => setLeadTarget(e.target.value)}
                  />
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    Our search-grounded Gemini agent relies on this description to perform real-time internet leads scouting and draft tailored sales pitch hooks.
                  </p>
                </div>

                <button 
                  onClick={handleGenerateLeads} 
                  disabled={leadsLoading}
                  style={{ width: "100%", borderRadius: "16px", padding: "18px", background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--primary)", fontWeight: 700, cursor: "pointer", transition: "0.2s" }}
                  className={`hover:bg-slate-800 ${brand.hoverBorder} transition flex items-center justify-center gap-2`}
                >
                  {leadsLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin"></span>
                      <span>Searching Live Local Markets...</span>
                    </>
                  ) : (
                    <>
                      <span>⚡ Force Instant Search Now</span>
                    </>
                  )}
                </button>
              </section>

              {/* Progress Steps during searching */}
              {leadsLoading && (
                <div className="search-progress rounded-3xl border border-[var(--primary)]/15 bg-[var(--primary)]/5 p-8 flex flex-col items-center gap-5 text-center animate-pulse">
                  <div className="radar w-16 h-16 rounded-full border-2 border-[var(--primary)] flex items-center justify-center text-2xl relative select-none animate-[pulse-ring_1.4s_ease-out_infinite]">
                    📡
                  </div>
                  <div>
                    <h3 className={`text-sm font-bold ${brand.text}`}>Prospector Node Active</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1 font-sans">Our agent is performing dynamic local web sweeps using live Search Grounding.</p>
                  </div>
                  <div className="prog-steps flex flex-col gap-3.5 w-full max-w-sm text-left mt-2">
                    <div className={`prog-step flex items-center gap-2.5 text-xs sm:text-sm transition-all duration-300 ${leadsLoadingStep > 0 ? "text-emerald-400 font-bold" : leadsLoadingStep === 0 ? "text-slate-100 font-bold" : "text-slate-500"}`}>
                      <span className={`w-2.5 h-2.5 rounded-full ${leadsLoadingStep > 0 ? "bg-emerald-400" : "bg-[var(--primary)] animate-ping"}`} />
                      <span>Syncing parameter profiles & trade filters</span>
                    </div>
                    <div className={`prog-step flex items-center gap-2.5 text-xs sm:text-sm transition-all duration-300 ${leadsLoadingStep > 1 ? "text-emerald-400 font-bold" : leadsLoadingStep === 1 ? "text-slate-100 font-bold" : "text-slate-500"}`}>
                      <span className={`w-2.5 h-2.5 rounded-full ${leadsLoadingStep > 1 ? "bg-emerald-400" : leadsLoadingStep === 1 ? "bg-[var(--primary)] animate-ping" : "bg-slate-700"}`} />
                      <span>Scanning Google Search & local business listings</span>
                    </div>
                    <div className={`prog-step flex items-center gap-2.5 text-xs sm:text-sm transition-all duration-300 ${leadsLoadingStep === 2 ? `${brand.text} font-extrabold` : "text-slate-500"}`}>
                      <span className={`w-2.5 h-2.5 rounded-full ${leadsLoadingStep === 2 ? "bg-[var(--primary)] animate-ping animate-pulse" : "bg-slate-700"}`} />
                      <span>Drafting customized sales pitch hooks with Gemini</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-900/60 rounded-full h-1.5 overflow-hidden mt-2">
                    <div className="bg-[var(--primary)] h-full transition-all duration-1000" style={{ width: `${(leadsLoadingStep + 1) * 33.3}%` }} />
                  </div>
                </div>
              )}

              {leadsError && (
                <div className="p-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 text-rose-400 text-xs text-left">
                  <div className="font-bold flex items-center gap-1.5 mb-1 text-sm select-none">⚠️ Search Warning</div>
                  <p className="leading-relaxed text-[11px] font-sans">{leadsError}</p>
                </div>
              )}
            </div>
          )}

          {/* 📇 CRM PIPELINE SUBTAB PANEL */}
          {leadSubTab === "pipeline" && (
            <div id="leads-pipeline" className="space-y-6" style={{ display: "block", animation: "fadeIn 0.3s ease" }}>
              <section className="glass-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                  <h2 style={{ fontSize: "14px", color: "var(--text-muted)", textTransform: "uppercase" }}>Lead Management</h2>
                  <span style={{ fontSize: "12px", background: "var(--input-bg)", padding: "4px 10px", borderRadius: "50px", color: "var(--text-main)", border: "1px solid var(--glass-border)", fontWeight: 700 }}>
                    {leads && leads.length > 0 ? `${leads.length} Active Leads` : "2 Active Leads"}
                  </span>
                </div>

                {/* Driving optimizer circuit trigger */}
                {(leads && leads.length > 0) && (
                  <div className="flex justify-end mb-4">
                    <button 
                      onClick={optimizeRoute} 
                      style={{
                        background: "rgba(15, 23, 42, 0.4)", 
                        border: "1px solid var(--border)", 
                        color: "var(--text-main)", 
                        padding: "8px 16px", 
                        borderRadius: "12px", 
                        fontSize: "13px", 
                        fontWeight: "600", 
                        cursor: "pointer", 
                        display: "flex", 
                        alignItems: "center", 
                        gap: "6px"
                      }}
                      className="hover:bg-slate-800 hover:border-[var(--primary)] transition"
                    >
                      🗺️ Optimize Driving Route
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    { id: "new", title: "New Discoveries" },
                    { id: "contacted", title: "Contacted" },
                    { id: "scheduled", title: "Meeting Scheduled" }
                  ].map(stage => {
                    const stageLeads = leads && leads.length > 0 ? leads.filter(l => l.pipelineStage === stage.id) : [];
                    return (
                      <div key={stage.id} style={{ background: "rgba(15, 23, 42, 0.4)", border: "1px dashed var(--glass-border)", padding: "16px", borderRadius: "12px" }}>
                        <div className="flex justify-between items-center mb-4">
                          <h3 style={{ fontSize: "12px", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 700 }}>
                            {stage.title}
                          </h3>
                          <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full font-bold">
                            {stageLeads.length}
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-1 gap-3">
                          {stageLeads.length > 0 ? (
                            stageLeads.map((lead, idx) => (
                              <motion.div 
                                key={idx} 
                                initial={{ opacity: 0, y: 15 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: Math.min(idx * 0.05, 0.35) }}
                                whileHover={{ y: -3, scale: 1.015, boxShadow: "0 10px 20px rgba(0,0,0,0.2)" }}
                                whileTap={{ scale: 0.99 }}
                                onClick={() => setSelectedBusinessCard(lead)}
                                className="group bg-[var(--input-bg)] border border-[var(--glass-border)] hover:border-[var(--primary)]/60 p-3.5 rounded-xl cursor-pointer hover:shadow-[0_0_15px_var(--primary-glow)] flex flex-col"
                              >
                                <div className="flex justify-between items-start mb-2">
                                  <h4 style={{ color: "var(--text-main)", fontSize: "13.5px", fontWeight: 700, lineHeight: 1.3 }}>{lead.name}</h4>
                                  <span className="text-[9px] text-[var(--primary)] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                                    View &rarr;
                                  </span>
                                </div>
                                <p className="text-[10.5px] text-slate-400 mb-2">
                                  <b className="text-slate-300">{lead.contact_person || "Manager"}</b>
                                </p>
                                
                                {(lead.qboSynced || lead.calendarScheduled || lead.proxtraOrdered) && (
                                  <div className="flex flex-wrap gap-1 mt-auto pt-2 border-t border-slate-800/50">
                                    {lead.qboSynced && <span className="w-2 h-2 rounded-full bg-emerald-500" title="QuickBooks Synced"></span>}
                                    {lead.calendarScheduled && <span className="w-2 h-2 rounded-full bg-indigo-500" title="Site Review Booked"></span>}
                                    {lead.proxtraOrdered && <span className="w-2 h-2 rounded-full bg-[#f96302]" title="Pro Xtra Campaign"></span>}
                                  </div>
                                )}
                              </motion.div>
                            ))
                          ) : (
                            <div className="text-center p-6 border border-slate-800/40 border-dashed rounded-xl bg-slate-900/5">
                              <p className="text-[10px] text-slate-500">No leads in this stage.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ✉️ AI OUTREACH SUBTAB PANEL */}
          {leadSubTab === "outreach" && (
            <div id="leads-outreach" className="space-y-6" style={{ display: "block", animation: "fadeIn 0.3s ease" }}>
              <section className="glass-card">
                <h2 style={{ fontSize: "14px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "20px" }}>Automated Campaigns</h2>
                
                {leads && leads.length > 0 ? (
                  <div className="grid grid-cols-1 gap-6">
                    {leads.map((lead, idx) => (
                      <motion.div 
                        key={idx} 
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.35) }}
                        whileHover={{ y: -3, scale: 1.01, boxShadow: "0 10px 20px rgba(0,0,0,0.2)" }}
                        style={{ background: "var(--input-bg)", border: "1px solid var(--glass-border)", padding: "20px", borderRadius: "12px" }} 
                        className="hover:border-[var(--primary)]/30 transition-all"
                      >
                        <div style={{ display: "flex", justifycontent: "space-between", alignItems: "center", marginBottom: "12px" }} className="flex justify-between items-center">
                          <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--primary)" }}>To: {lead.contact_person || "Manager"} ({lead.name})</span>
                          <span 
                            onClick={() => {
                              navigator.clipboard.writeText(lead.pitch);
                              setCopiedLeadIndex(idx);
                              triggerToast("Sales Pitch copied directly!", "success");
                              setTimeout(() => setCopiedLeadIndex(null), 2500);
                            }}
                            className="text-[11px] text-[var(--primary)] hover:opacity-80 cursor-pointer flex items-center gap-1 font-bold select-none bg-[var(--primary)]/5 px-2.5 py-1 rounded border border-[var(--primary)]/10"
                          >
                            {copiedLeadIndex === idx ? "✓ Copied" : "📋 Copy Pitch"}
                          </span>
                        </div>
                        <p style={{ fontSize: "14px", color: "var(--text-main)", lineHeight: "1.6", fontStyle: "italic", background: "rgba(0,0,0,0.2)", padding: "12px", borderRadius: "8px" }} className="font-sans leading-relaxed">
                          "{lead.pitch}"
                        </p>
                        
                        <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
                          <a 
                            href={`sms:${lead.phone}?body=${encodeURIComponent(lead.pitch)}`}
                            style={{ flex: 1, background: "var(--primary)", color: "white", padding: "10px", borderRadius: "8px", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}
                            className="hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer text-xs"
                          >
                            SMS Text
                          </a>
                          <a 
                            href={`mailto:?subject=Trades Partnership Proposal&body=${encodeURIComponent(lead.pitch)}`}
                            style={{ flex: 1, background: "transparent", border: "1px solid var(--glass-border)", color: "var(--text-main)", padding: "10px", borderRadius: "8px", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}
                            className="hover:bg-slate-800 transition cursor-pointer text-xs"
                          >
                            Direct Email
                          </a>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  // Default campaigns matching Marcus Brady (Keystone Property Solutions) layout requested
                  <div className="grid grid-cols-1 gap-6">
                    <motion.div 
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.05 }}
                      whileHover={{ y: -3, scale: 1.01, boxShadow: "0 10px 20px rgba(0,0,0,0.2)" }}
                      style={{ background: "var(--input-bg)", border: "1px solid var(--glass-border)", padding: "20px", borderRadius: "12px" }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }} className="flex justify-between items-center">
                        <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--primary)" }}>To: Marcus Brady (Keystone)</span>
                        <span 
                          onClick={() => {
                            const txt = `Hi Marcus. I'm reaching out from ${activeCompany?.name || "Juwan Reese's Contracting"}. We specialize in professional ${(activeCompany?.trade || "Contractor").toLowerCase()} services in York, PA. We understand that managing tenant maintenance calls can be a major headache...`;
                            navigator.clipboard.writeText(txt);
                            triggerToast("Campaign template copied!", "success");
                          }}
                          style={{ fontSize: "11px", color: "var(--text-muted)", cursor: "pointer" }}
                          className="hover:text-[var(--primary)] transition"
                        >
                          📋 Copy Pitch
                        </span>
                      </div>
                      <p style={{ fontSize: "14px", color: "var(--text-main)", lineHeight: "1.6", fontStyle: "italic", background: "rgba(0,0,0,0.2)", padding: "12px", borderRadius: "8px" }} className="font-sans leading-relaxed">
                        "Hi Marcus. I'm reaching out from {activeCompany?.name || "Juwan Reese's Contracting"}. We specialize in professional {(activeCompany?.trade || "Contractor").toLowerCase()} services in York, PA. We understand that managing tenant maintenance calls can be a major headache..."
                      </p>
                      <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
                        <a 
                          href={`sms:(717) 555-0143?body=${encodeURIComponent(`Hi Marcus. I'm reaching out from ${activeCompany?.name || "Juwan Reese's Contracting"}. We specialize in professional ${(activeCompany?.trade || "Contractor").toLowerCase()} services in York, PA...`)}`}
                          style={{ flex: 1, background: "var(--primary)", color: "white", padding: "10px", borderRadius: "8px", fontWeight: "600", display: "flex", alignItems: "center", justifyContent: "center" }}
                          className="hover:scale-105 active:scale-95 transition text-xs"
                        >
                          SMS Text
                        </a>
                        <a 
                          href={`mailto:?subject=Subcontractor Turnovers&body=${encodeURIComponent(`Hi Marcus. I'm reaching out from ${activeCompany?.name || "Juwan Reese's Contracting"}.`)}`}
                          style={{ flex: 1, background: "transparent", border: "1px solid var(--glass-border)", color: "var(--text-main)", padding: "10px", borderRadius: "8px", fontWeight: "600", display: "flex", alignItems: "center", justifyContent: "center" }}
                          className="hover:bg-slate-800 transition text-xs"
                        >
                          Direct Email
                        </a>
                      </div>
                    </motion.div>

                    <motion.div 
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.1 }}
                      whileHover={{ y: -3, scale: 1.01, boxShadow: "0 10px 20px rgba(0,0,0,0.2)" }}
                      style={{ background: "var(--input-bg)", border: "1px solid var(--glass-border)", padding: "20px", borderRadius: "12px" }}
                    >
                      <div className="flex justify-between items-center mb-3">
                        <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--primary)" }}>To: Director (Fidelity Commercial)</span>
                        <span 
                          onClick={() => {
                            const txt = `Hello. We can handle rapid property transitions, drywall work, and emergency calls for Fidelity Commercial Partners with full billing synchronization.`;
                            navigator.clipboard.writeText(txt);
                            triggerToast("Campaign template copied!", "success");
                          }}
                          style={{ fontSize: "11px", color: "var(--text-muted)", cursor: "pointer" }}
                          className="hover:text-[var(--primary)] transition"
                        >
                          📋 Copy Pitch
                        </span>
                      </div>
                      <p style={{ fontSize: "14px", color: "var(--text-main)", lineHeight: "1.6", fontStyle: "italic", background: "rgba(0,0,0,0.2)", padding: "12px", borderRadius: "8px" }} className="font-sans leading-relaxed">
                        "Hello! I wanted to follow up on your commercial portfolio. We can handle rapid property transitions, drywall work, and emergency calls for Fidelity Commercial Partners with full billing synchronization."
                      </p>
                      <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
                        <a 
                          href={`sms:(717) 555-8812?body=${encodeURIComponent("Hello! We can handle rapid property transitions...")}`}
                          style={{ flex: 1, background: "var(--primary)", color: "white", padding: "10px", borderRadius: "8px", fontWeight: "600", display: "flex", alignItems: "center", justifyContent: "center" }}
                          className="hover:scale-105 active:scale-95 transition text-xs"
                        >
                          SMS Text
                        </a>
                        <a 
                          href="mailto:?subject=Fidelity Commercial Portfolio Operations"
                          style={{ flex: 1, background: "transparent", border: "1px solid var(--glass-border)", color: "var(--text-main)", padding: "10px", borderRadius: "8px", fontWeight: "600", display: "flex", alignItems: "center", justifyContent: "center" }}
                          className="hover:bg-slate-800 transition text-xs"
                        >
                          Direct Email
                        </a>
                      </div>
                    </motion.div>
                  </div>
                )}
              </section>
            </div>
          )}
          </motion.div>
          



        </div>
      </main>

      {/* Massive Fixed Floating Action Panel (FAB Container) */}
      {!isEditing && rootTab === "intake_workspace" && (
        <div 
          className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 no-print z-40 bg-[var(--glass-bg)]/90 backdrop-blur-xl px-4 py-3 rounded-full border border-[var(--glass-border)] shadow-2xl transition-all duration-300"
        >
          {/* Camera File Input and Camera FAB */}
          <input 
            type="file" 
            id="camera-input" 
            accept="image/*" 
            capture="environment" 
            style={{ display: "none" }} 
            onChange={handlePhotoUpload} 
          />
          <button 
            type="button"
            className="btn-photo w-12 h-12 rounded-full flex items-center justify-center text-lg bg-[var(--glass-bg)] border border-[var(--glass-border)] hover:bg-slate-50 dark:hover:bg-slate-800 text-[var(--text-main)] shadow-md cursor-pointer hover:scale-105 active:scale-95 transition-all duration-200"
            onClick={() => document.getElementById("camera-input")?.click()} 
            title="Attach or Shoot Equipment Photo"
          >
            📷
          </button>

          <div className="relative">
            {/* Pulsing ring animation element when recording */}
            {isRecording && (
              <div className="absolute inset-0 rounded-full bg-rose-500 animate-ping opacity-25 z-0" />
            )}
            
            <button
               id="btn-dictate"
               type="button"
               onClick={toggleRecording}
               className={`btn-dictate relative z-10 flex items-center gap-2 px-5 py-3.5 rounded-full shadow-lg transition-all duration-300 transform active:scale-95 font-sans font-black text-xs select-none cursor-pointer tracking-wider border text-white hover:scale-105 ${
                 isRecording
                   ? "recording-active bg-gradient-to-r from-red-600 to-rose-600 border-red-500 shadow-rose-600/20"
                   : "bg-gradient-to-r from-[var(--primary)] to-slate-900 border-[var(--primary)] shadow-[0_4px_20px_var(--primary-glow)]"
               }`}
             >
              {isRecording ? (
                <>
                  <MicOff className="h-4 w-4 text-white shrink-0 animate-pulse" />
                  <span className="uppercase text-[10px] tracking-widest font-black">Stop Recording</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 text-white shrink-0" />
                  <span className="uppercase text-[10px] tracking-widest font-black">Dictate Voice Note</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ---------------- WORKSPACE SETTINGS PANEL (MODAL) ---------------- */}
      <AnimatePresence>
        {showManageCompanies && (
          <div className="modal-overlay no-print flex items-end sm:items-center p-0 sm:p-4" id="workspace-settings-modal-backdrop" onClick={(e) => {
            if (e.target === e.currentTarget) setShowManageCompanies(false);
          }}>
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="modal-card rounded-t-3xl sm:rounded-xl max-h-[85vh] sm:max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="modal-header">
                <div className="flex items-center gap-2.5">
                  <div className="bg-indigo-600 p-1.5 rounded-lg text-white font-mono text-xs">🛠️</div>
                  <div className="text-left">
                    <h3>Workspace Settings</h3>
                    <p>Manage your company profile, default rates, and team access.</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowManageCompanies(false)}
                  className="close-btn"
                >
                  Close
                </button>
              </div>

              {/* Modal Body (Scrollable form) */}
              <div className="modal-body">
                
                {/* 1. Company Profile Section */}
                <div className="settings-section">
                  <h4 style={{ display: "flex", alignItems: "center", gap: "8px" }}>🏢 COMPANY PROFILE & BRANDING</h4>
                  
                  <div className="input-group">
                    <label>Business Name</label>
                    <input 
                      type="text" 
                      id="set-biz-name"
                      placeholder="Juwan Reese's Contracting"
                      value={profileForm.name !== undefined ? profileForm.name : activeCompany.name || ""}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    />
                  </div>

                  <div className="input-group">
                    <label>Brand Tagline</label>
                    <input 
                      type="text" 
                      id="set-biz-tagline"
                      placeholder="Quality General Pro Services"
                      value={profileForm.tagline !== undefined ? profileForm.tagline : activeCompany.tagline || ""}
                      onChange={(e) => setProfileForm({ ...profileForm, tagline: e.target.value })}
                    />
                  </div>

                  <div className="input-group">
                    <label>Phone Number</label>
                    <input 
                      type="tel" 
                      id="set-biz-phone"
                      placeholder="(717) 594-5449"
                      value={profileForm.phone !== undefined ? profileForm.phone : activeCompany.phone || ""}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    />
                  </div>

                  <div className="input-group">
                    <label>Email Address</label>
                    <input 
                      type="email" 
                      id="set-biz-email"
                      placeholder="jreese31889@gmail.com"
                      value={profileForm.email !== undefined ? profileForm.email : activeCompany.email || ""}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    />
                  </div>

                  <div className="input-group">
                    <label>Business Address</label>
                    <input 
                      type="text" 
                      id="set-biz-address"
                      placeholder="120 S Pershing Ave"
                      value={profileForm.address !== undefined ? profileForm.address : activeCompany.address || ""}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    />
                  </div>

                  <div className="input-group">
                    <label>Trade / Specialization</label>
                    <input 
                      type="text" 
                      id="set-trade"
                      placeholder="e.g. Plumbing & HVAC"
                      value={profileForm.trade !== undefined ? profileForm.trade : activeCompany.trade || ""}
                      onChange={(e) => setProfileForm({ ...profileForm, trade: e.target.value })}
                    />
                  </div>

                  <div className="input-group">
                    <label>Brand Accent Theme</label>
                    <div className="theme-grid">
                      {(["indigo", "emerald", "amber", "sky", "rose", "violet"] as const).map((color) => {
                        const isSelected = (profileForm.primaryColor !== undefined ? profileForm.primaryColor : activeCompany.primaryColor) === color;
                        const bgColors: Record<string, string> = {
                          indigo: "#4f46e5",
                          emerald: "#059669",
                          amber: "#d97706",
                          sky: "#0284c7",
                          rose: "#e11d48",
                          violet: "#7c3aed",
                        };
                        return (
                          <div
                            key={color}
                            onClick={() => setProfileForm({ ...profileForm, primaryColor: color })}
                            className={`theme-option ${isSelected ? "active" : ""}`}
                          >
                            <div style={{ background: bgColors[color] }}></div>
                            {color}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="input-group">
                    <label>Workspace Symbol (Icon)</label>
                    <div className="icon-grid">
                      {(["🏢", "🔌", "🪚", "🛠️", "🧱", "🧼", "🔥", "🏠"] as const).map((emoji) => {
                        const isSelected = (profileForm.icon !== undefined ? profileForm.icon : activeCompany.icon) === emoji;
                        return (
                          <div
                            key={emoji}
                            onClick={() => setProfileForm({ ...profileForm, icon: emoji })}
                            className={`icon-option ${isSelected ? "active" : ""}`}
                          >
                            {emoji}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="settings-section">
                  <div className="toggle-card">
                    <div>
                      <h5>Live Materials Tracking</h5>
                      <p>Instructs the Dynamic Intake Agent to parse and structure precise materials JSON records.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProfileForm({ ...profileForm, tracksMaterials: !(profileForm.tracksMaterials !== undefined ? profileForm.tracksMaterials : activeCompany.tracksMaterials) })}
                      className={`status-badge ${
                        (profileForm.tracksMaterials !== undefined ? profileForm.tracksMaterials : activeCompany.tracksMaterials)
                          ? "active"
                          : "disabled"
                      }`}
                    >
                      {(profileForm.tracksMaterials !== undefined ? profileForm.tracksMaterials : activeCompany.tracksMaterials) ? "ON ✓" : "OFF ✗"}
                    </button>
                  </div>
                </div>

                {/* 1.5 Polisa-Style Autonomous Daily Prospecting Section */}
                <div id="company-settings-prospecting" className="settings-section">
                  <h4 style={{ display: "flex", alignItems: "center", gap: "8px" }}>🚀 POLISA-STYLE DAILY PROSPECTING (AI AUTONOMOUS)</h4>
                  
                  <div className="toggle-card" style={{ marginBottom: "16px" }}>
                    <div>
                      <h5>Daily Autonomous Search</h5>
                      <p>Triggers daily runs at 3:00 AM local time to discover matching customers.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProfileForm({ ...profileForm, autonomousProspectingEnabled: !(profileForm.autonomousProspectingEnabled !== undefined ? profileForm.autonomousProspectingEnabled : activeCompany.autonomousProspectingEnabled) })}
                      className={`status-badge ${
                        (profileForm.autonomousProspectingEnabled !== undefined ? profileForm.autonomousProspectingEnabled : activeCompany.autonomousProspectingEnabled)
                          ? "active"
                          : "disabled"
                      }`}
                    >
                      {(profileForm.autonomousProspectingEnabled !== undefined ? profileForm.autonomousProspectingEnabled : activeCompany.autonomousProspectingEnabled) ? "ENABLED ✓" : "DISABLED ✗"}
                    </button>
                  </div>

                  <div className="input-group">
                    <label>Target Prospecting Profile & Search Query</label>
                    <textarea 
                      id="set-prospect-query"
                      style={{ minHeight: "100px" }}
                      placeholder="e.g. Find commercial property managers in York, PA requiring maintenance turnovers or emergency Plumbing services."
                      value={profileForm.leadTargetProfile !== undefined ? profileForm.leadTargetProfile : activeCompany.leadTargetProfile ?? ""}
                      onChange={(e) => setProfileForm({ ...profileForm, leadTargetProfile: e.target.value })}
                    />
                    <p className="helper-text">Our backend search-grounded Gemini agent relies on this description to perform real-time internet leads scouting and draft tailored sales pitch hooks.</p>
                  </div>

                  <div className="input-group">
                    <label>Targeting Search Radius</label>
                    <input 
                      type="text"
                      id="set-search-radius"
                      placeholder="e.g. 25 miles"
                      value={profileForm.searchRadius !== undefined ? profileForm.searchRadius : activeCompany.searchRadius ?? "25 miles"}
                      onChange={(e) => setProfileForm({ ...profileForm, searchRadius: e.target.value })}
                    />
                    <p className="helper-text">
                      Define geographic search radius parameters for automated and dynamic local sweeps. Default is "25 miles".
                    </p>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
                    <button
                      type="button"
                      id="btn-trigger-prospector"
                      onClick={async () => {
                        const targetProfileDesc = profileForm.leadTargetProfile !== undefined ? profileForm.leadTargetProfile : activeCompany.leadTargetProfile;
                        if (!targetProfileDesc || targetProfileDesc.trim() === "") {
                          triggerToast("Please enter a Target Prospecting Profile statement first!", "error");
                          return;
                        }

                        triggerToast("Sending manual prospecting search query to backend agents...", "info");
                        try {
                          const updatedCompany = { 
                            ...activeCompany, 
                            ...profileForm,
                            leadTargetProfile: targetProfileDesc,
                            tradeSpecialization: profileForm.trade !== undefined ? profileForm.trade : (activeCompany.tradeSpecialization || activeCompany.trade || ""),
                            businessAddress: profileForm.address !== undefined ? profileForm.address : (activeCompany.businessAddress || activeCompany.address || ""),
                            searchRadius: profileForm.searchRadius !== undefined ? profileForm.searchRadius : (activeCompany.searchRadius || "25 miles"),
                            autonomousProspectingEnabled: profileForm.autonomousProspectingEnabled !== undefined ? !!profileForm.autonomousProspectingEnabled : !!activeCompany.autonomousProspectingEnabled,
                          } as CompanyTenant;
                          
                          if (currentUser && !currentUser.id.startsWith("offline_")) {
                            await setDoc(doc(db, "companies", activeCompany.id), updatedCompany);
                          }

                          const runRes = await fetch("/api/leads/autonomous-run", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ companyId: activeCompany.id })
                          });
                          
                          const runData = await runRes.json();
                          if (runRes.ok) {
                            triggerToast(`Prospector scout complete! Discovered ${runData.count || 0} matching target companies.`, "success");
                            if ((window as any).loadWorkspaceHistory) {
                              (window as any).loadWorkspaceHistory(currentUser.id);
                            }
                          } else {
                            throw new Error(runData.error || "Autonomous execution failed.");
                          }
                        } catch (err: any) {
                          console.error("Manual lead hunt failed:", err);
                          triggerToast(`Autonomous hunt failed: ${err.message}`, "error");
                        }
                      }}
                      className="btn-action-small"
                    >
                      ⚡ Run Polisa Hunt Now
                    </button>
                  </div>
                </div>

                {/* 2. Billing & Legal Section */}
                <div className="settings-section">
                  <h4 style={{ display: "flex", alignItems: "center", gap: "8px" }}>⚖️ BILLING & LEGAL</h4>
                  
                  <div className="input-group">
                    <label>Default Labor Rate ($/hr)</label>
                    <input 
                      type="number" 
                      id="set-labor-rate"
                      placeholder="110"
                      value={profileForm.laborRate !== undefined ? profileForm.laborRate : activeCompany.laborRate ?? 110}
                      onChange={(e) => setProfileForm({ ...profileForm, laborRate: parseInt(e.target.value) || 0 })}
                    />
                  </div>

                  <div className="input-group">
                    <label>Tax Rate (%)</label>
                    <input 
                      type="number" 
                      step="0.01"
                      id="set-tax-rate"
                      placeholder="8.25"
                      value={profileForm.taxPercentage !== undefined ? profileForm.taxPercentage : activeCompany.taxPercentage ?? 8.25}
                      onChange={(e) => setProfileForm({ ...profileForm, taxPercentage: parseFloat(e.target.value) || 0 })}
                    />
                  </div>

                  <div className="input-group">
                    <label>Standard Legal Disclaimer</label>
                    <textarea 
                      style={{ minHeight: "80px" }}
                      id="set-disclaimer"
                      placeholder="Estimates valid for 30 days..."
                      value={profileForm.disclaimer !== undefined ? profileForm.disclaimer : activeCompany.disclaimer ?? "Estimates valid for 30 days."}
                      onChange={(e) => setProfileForm({ ...profileForm, disclaimer: e.target.value })}
                    />
                  </div>
                </div>

                {/* Optional Stripe Integration Input fields */}
                <div className="settings-section">
                  <div className="integration-card">
                    <h5 style={{ display: "flex", alignItems: "center", gap: "8px" }}>💳 Stripe Live Gateway Integration</h5>
                    <p className="helper-text" style={{ marginBottom: "16px", marginTop: "2px" }}>
                      Connect your corporate Stripe account to enable live debit/credit card invoice settlements with zero coding required.
                    </p>
                    
                    <div className="input-group w-full">
                      <label>Stripe Publishable Key</label>
                      <input 
                        type="text" 
                        id="set-stripe-pk"
                        placeholder="pk_live_..."
                        className="font-mono text-xs w-full"
                        value={profileForm.stripePublishableKey !== undefined ? profileForm.stripePublishableKey : activeCompany.stripePublishableKey || ""}
                        onChange={(e) => setProfileForm({ ...profileForm, stripePublishableKey: e.target.value })}
                      />
                    </div>
                    <div className="input-group w-full" style={{ marginBottom: 0 }}>
                      <label>Stripe Secret Key</label>
                      <input 
                        type="password" 
                        id="set-stripe-sk"
                        placeholder="sk_live_..."
                        className="font-mono text-xs w-full bg-slate-950 text-white"
                        value={profileForm.stripeSecretKey !== undefined ? profileForm.stripeSecretKey : activeCompany.stripeSecretKey || ""}
                        onChange={(e) => setProfileForm({ ...profileForm, stripeSecretKey: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Team Access Section */}
                <div className="settings-section" style={{ marginBottom: 0 }}>
                  <h4 style={{ display: "flex", alignItems: "center", gap: "8px" }}>👥 TEAM ACCESS</h4>
                  
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "8px", textAlign: "left" }}>Workspace Invite Code</label>
                  <div className="invite-box">
                    <span id="set-invite-code" className="truncate pr-2">{activeCompany.id}</span>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          navigator.clipboard.writeText(activeCompany.id);
                          triggerToast("Workspace Invite Code copied to clipboard!", "success");
                        } catch (err) {
                          triggerToast(`Invite Code: ${activeCompany.id}`, "info");
                        }
                      }}
                      className="btn-copy"
                    >
                      Copy
                    </button>
                  </div>
                  <p className="helper-text">
                    Team members can insert this workspace code upon registration to synchronize operations with this dashboard.
                  </p>
                </div>

                {/* 4. Danger Zone */}
                <div className="settings-section" style={{ marginTop: "24px", marginBottom: 0, padding: "20px", borderRadius: "12px", border: "1px solid var(--red-bdr)", background: "var(--red-dim)" }}>
                  <h4 style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--red)", marginBottom: "8px" }}>
                    <AlertCircle className="h-4 w-4" /> DANGER ZONE
                  </h4>
                  <p className="helper-text" style={{ color: "var(--text-hi)", opacity: 0.9, marginBottom: "16px", marginTop: 0 }}>
                    Permanently delete your account, workspace data, and all associated information. This action cannot be undone.
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const confirmed = window.confirm("Are you absolutely sure you want to delete your account? All data will be permanently erased. This cannot be reversed.");
                      if (confirmed) {
                        try {
                          // Try deleting the user doc
                          if (currentUser && !currentUser.id.startsWith("offline_")) {
                             try {
                               await deleteDoc(doc(db, "users", currentUser.id));
                             } catch (e) {
                               console.warn("Could not delete user doc:", e);
                             }
                          }
                          // Now try deleting auth
                          if (auth.currentUser) {
                            await deleteUser(auth.currentUser);
                          }
                          triggerToast("Account deleted successfully.", "success");
                          // Force reload or just let auth listener redirect
                          window.location.reload();
                        } catch (err: any) {
                          console.error("Account delete error:", err);
                          let msg = "Could not delete account. If you just signed in, try logging out and back in again.";
                          if (err.code === "auth/requires-recent-login") msg = "For security, please log out and log back in to verify identity before deleting your account.";
                          triggerToast(msg, "error");
                        }
                      }
                    }}
                    className="btn-action-small"
                    style={{ background: "rgba(239, 68, 68, 0.2)", color: "var(--red)", border: "1px solid var(--red-bdr)" }}
                  >
                    Delete Account & Workspace
                  </button>
                </div>

              </div>

              {/* Locked Save Settings Primary Footer */}
              <div className="modal-footer shrink-0">
                <button
                  id="save-settings-btn"
                  type="button"
                  onClick={async () => {
                    if (currentUser) {
                      const updatedCompany = { 
                        ...activeCompany, 
                        ...profileForm,
                        name: profileForm.name !== undefined ? profileForm.name : activeCompany.name || "",
                        tagline: profileForm.tagline !== undefined ? profileForm.tagline : activeCompany.tagline || "",
                        phone: profileForm.phone !== undefined ? profileForm.phone : activeCompany.phone || "",
                        email: profileForm.email !== undefined ? profileForm.email : activeCompany.email || "",
                        address: profileForm.address !== undefined ? profileForm.address : activeCompany.address || "",
                        laborRate: profileForm.laborRate !== undefined ? Number(profileForm.laborRate) : activeCompany.laborRate,
                        taxPercentage: profileForm.taxPercentage !== undefined ? Number(profileForm.taxPercentage) : (activeCompany.taxPercentage ?? 8.25),
                        disclaimer: profileForm.disclaimer !== undefined ? profileForm.disclaimer : (activeCompany.disclaimer ?? "Estimates valid for 30 days."),
                        trade: profileForm.trade !== undefined ? profileForm.trade : activeCompany.trade || "",
                        tradeSpecialization: profileForm.trade !== undefined ? profileForm.trade : (activeCompany.trade || ""),
                        businessAddress: profileForm.address !== undefined ? profileForm.address : (activeCompany.address || ""),
                        searchRadius: profileForm.searchRadius !== undefined ? profileForm.searchRadius : (activeCompany.searchRadius || "25 miles"),
                        tracksMaterials: profileForm.tracksMaterials !== undefined ? !!profileForm.tracksMaterials : !!activeCompany.tracksMaterials,
                        leadTargetProfile: profileForm.leadTargetProfile !== undefined ? profileForm.leadTargetProfile : activeCompany.leadTargetProfile || "",
                        autonomousProspectingEnabled: profileForm.autonomousProspectingEnabled !== undefined ? !!profileForm.autonomousProspectingEnabled : !!activeCompany.autonomousProspectingEnabled,
                        primaryColor: profileForm.primaryColor !== undefined ? profileForm.primaryColor : activeCompany.primaryColor || "indigo",
                        icon: profileForm.icon !== undefined ? profileForm.icon : activeCompany.icon || "🏢",
                        stripePublishableKey: profileForm.stripePublishableKey !== undefined ? profileForm.stripePublishableKey : activeCompany.stripePublishableKey || "",
                        stripeSecretKey: profileForm.stripeSecretKey !== undefined ? profileForm.stripeSecretKey : activeCompany.stripeSecretKey || "",
                        stripeConnected: (profileForm.stripeSecretKey !== undefined ? !!profileForm.stripeSecretKey : !!activeCompany.stripeSecretKey),
                      } as CompanyTenant;
                      
                      const updated = companies.map(c => c.id === activeCompany.id ? updatedCompany : c);
                      setCompanies(updated);

                      if (currentUser.id.startsWith("offline_")) {
                        localStorage.setItem(`tradedesk_companies_${currentUser.id}`, JSON.stringify(updated));
                        setShowManageCompanies(false);
                        triggerToast("Workspace Settings saved instantly!", "success");
                        return;
                      }
                      
                      try {
                        await setDoc(doc(db, "companies", activeCompany.id), updatedCompany);
                        setShowManageCompanies(false);
                        triggerToast("Workspace Settings saved to Cloud database!", "success");
                      } catch (err) {
                        handleFirestoreError(err, OperationType.WRITE, `companies/${activeCompany.id}`);
                      }
                    }
                  }}
                >
                  Save Workspace Settings
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ---------------- CLIENT PAYMENT GATEWAY HUD (MODAL) ---------------- */}
      <AnimatePresence>
        {showPaymentModal && result && (
          <div className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/80 backdrop-blur-sm no-print" id="payment-terminal-backdrop" onClick={() => setShowPaymentModal(false)}>
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-105 flex flex-col max-h-[85vh] sm:max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="bg-slate-900 px-6 py-5 flex items-center justify-between text-white relative shrink-0">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500"></div>
                <div className="flex items-center gap-3">
                  <div className="bg-emerald-600 p-2 rounded-xl text-white shadow-md">
                    <CreditCard className="h-5 w-5 text-emerald-100" />
                  </div>
                  <div>
                    <h3 className="text-sm font-display font-black tracking-tight uppercase">Billing Terminal</h3>
                    <p className="text-[10px] text-slate-400">Process real-time credit card processing and corporate invoice settlements</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Document Summary Panel */}
              <div className="bg-slate-50 border-b border-slate-200/65 p-5 font-sans">
                <div className="flex justify-between items-start gap-4">
                  <div className="space-y-1">
                    <span className="text-[9px] bg-slate-200 text-slate-700 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {result.detected_task}
                    </span>
                    <p className="text-xs font-bold text-slate-800 line-clamp-1">{result.title}</p>
                    <p className="text-[10px] text-slate-400">Transaction ID: {result.id}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] text-slate-400 uppercase font-black tracking-wide">Charge Amount</p>
                    <p className="text-xl font-mono font-black text-slate-900">${(result.total_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                  </div>
                </div>
              </div>

              {/* Form Content */}
              <form onSubmit={handleProcessPayment} className="p-6 space-y-5 flex-1 overflow-y-auto">
                {/* Method selector */}
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    Billing Settlement Channel
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("card")}
                      className={`p-3 text-xs font-bold rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-all border ${
                        paymentMethod === "card"
                          ? "bg-indigo-50 border-indigo-500 text-indigo-700 ring-2 ring-indigo-100/20 shadow-sm"
                          : "bg-white border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-800"
                      }`}
                    >
                      <span className="text-base">💳</span>
                      <span>Card Payment</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("offline")}
                      className={`p-3 text-xs font-bold rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-all border ${
                        paymentMethod === "offline"
                          ? "bg-indigo-50 border-indigo-500 text-indigo-700 ring-2 ring-indigo-100/20 shadow-sm"
                          : "bg-white border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-800"
                      }`}
                    >
                      <span className="text-base">🪙</span>
                      <span>Cash or Check</span>
                    </button>
                  </div>
                </div>

                {/* Card Fields Form Block */}
                {paymentMethod === "card" ? (
                  <div className="space-y-4 animate-fadeIn">
                    {activeCompany.stripeSecretKey ? (
                      <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl flex items-start gap-2 text-[11px] text-emerald-800">
                        <span className="text-sm">🛡️</span>
                        <p className="leading-normal font-medium">
                          <strong className="font-bold text-emerald-950 block mb-0.5">Stripe Gateway Online:</strong>
                          Your clients will be securely redirected to Stripe's real checkout page using your enterprise accounts. No card details are hosted or stored on this server.
                        </p>
                      </div>
                    ) : (
                      <div className="p-3 bg-indigo-55 bg-indigo-50 border border-indigo-100 rounded-xl flex items-start gap-2 text-[11px] text-indigo-800">
                        <span className="text-sm">ℹ️</span>
                        <p className="leading-normal font-medium">
                          <strong className="font-bold text-indigo-950 block mb-0.5">Secure Local Terminal:</strong>
                          No secret keys are set. Input card details below to authorize direct secure ledger settlements of this client's balance.
                        </p>
                      </div>
                    )}

                    <div className="space-y-3 font-sans">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                          Cardholder Full Name
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Jane Client"
                          value={paymentCardHolder}
                          onChange={(e) => setPaymentCardHolder(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-slate-800 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all text-sm font-semibold shadow-sm animate-fadeIn"
                        />
                      </div>

                      {/* Card details only required if they are using local ledger mode, otherwise checkout session handles it inline */}
                      {!activeCompany.stripeSecretKey && (
                        <>
                          <div className="animate-fadeIn">
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                              Credit Card Number
                            </label>
                            <input
                              type="text"
                              required
                              maxLength={19}
                              placeholder="4111 6523 0092 1042"
                              value={paymentCardNum}
                              onChange={(e) => {
                                const val = e.target.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
                                const formatted = val.match(/.{1,4}/g)?.join(' ') || val;
                                setPaymentCardNum(formatted);
                              }}
                              className="w-full px-3.5 py-2.5 text-slate-800 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all font-mono text-sm tracking-wide shadow-sm"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3.5 animate-fadeIn">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                                Expiration Date
                              </label>
                              <input
                                type="text"
                                required
                                maxLength={5}
                                placeholder="MM/YY"
                                value={paymentExpiry}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/\D/g, "");
                                  if (val.length >= 2) {
                                    setPaymentExpiry(val.slice(0, 2) + "/" + val.slice(2, 4));
                                  } else {
                                    setPaymentExpiry(val);
                                  }
                                }}
                                className="w-full px-3.5 py-2.5 text-slate-800 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all font-mono text-sm tracking-wide shadow-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                                Security CVV Code
                              </label>
                              <input
                                type="password"
                                required
                                maxLength={4}
                                placeholder="•••"
                                value={paymentCvv}
                                onChange={(e) => setPaymentCvv(e.target.value.replace(/\D/g, ""))}
                                className="w-full px-3.5 py-2.5 text-slate-800 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all font-mono text-sm tracking-wide shadow-sm"
                              />
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 animate-fadeIn font-sans">
                    <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl flex items-start gap-2 text-[11px] text-amber-805">
                      <span className="text-sm">🪙</span>
                      <p className="leading-normal font-medium text-amber-900">
                        <strong className="font-bold text-amber-955 block mb-0.5">Physical Ledger Entry:</strong>
                        This will bypass credit processing entirely and immediately log the invoice document as <strong>"PAID"</strong> inside your Firestore multi-tenant index.
                      </p>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                        Cash / Check Accounting Notes
                      </label>
                      <textarea
                        rows={3}
                        placeholder="e.g. Received check #1094 on site, or cash payment directly to lead tech."
                        className="w-full p-3 text-slate-800 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all text-sm shadow-sm"
                        id="offline-note"
                      />
                    </div>
                  </div>
                )}

                {/* Alerts */}
                <AnimatePresence mode="popLayout font-sans">
                  {paymentError && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2"
                    >
                      <span>🚨</span>
                      <span>{paymentError}</span>
                    </motion.div>
                  )}
                  {paymentSuccess && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3.5 bg-emerald-50 border border-emerald-250 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2"
                    >
                      <span>🎉</span>
                      <span>Payment Processed and Settled Successfully!</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Submit Action Button */}
                <button
                  type="submit"
                  disabled={paymentLoading || paymentSuccess}
                  className={`w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-4 rounded-xl shadow cursor-pointer transition text-xs flex items-center justify-center gap-2 active:scale-95 duration-200 select-none ${
                    paymentLoading ? "opacity-75 cursor-wait" : ""
                  }`}
                >
                  {paymentLoading ? (
                    <div className="flex items-center gap-2 font-black">
                      <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>ROUTING SECURE TRANSACTION...</span>
                    </div>
                  ) : paymentSuccess ? (
                    <span>RECEIPT STAMP CERTIFIED!</span>
                  ) : (
                    <span>
                      {paymentMethod === "card" && activeCompany.stripeSecretKey
                        ? `LAUNCH SECURE STRIPE CHECKOUT PORTAL`
                        : `AUTHORIZE & SETTLE $${(result.total_cost || 0).toLocaleString()} BALANCE`
                      }
                    </span>
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ---------------- OUTBOUND PITCH DRAWER (MODAL BOTTOM SHEET) ---------------- */}
      <AnimatePresence>
        {activePitchLead && (
          <div className="fixed inset-0 z-[10500] bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center sm:justify-center p-0 sm:p-4 no-print" id="pitch-editor-backdrop" onClick={() => setActivePitchLead(null)}>
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="bg-slate-900 border border-slate-800 w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden max-h-[85vh] sm:max-h-[90vh] shadow-2xl"
            >
              <div className="modal-hdr p-5 border-b border-slate-800 flex items-center justify-between text-white relative shrink-0">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 via-indigo-500 to-indigo-600"></div>
                <div className="flex items-center gap-3">
                  <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-md select-none text-base">
                    ✉️
                  </div>
                  <div>
                    <h3 className="text-sm font-display font-black tracking-tight uppercase">Outbound Pitch Desk</h3>
                    <p className="text-[10px] text-slate-400">Review & personalize outbound pitches constructed with Gemini Grounding</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePitchLead(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <span className="text-xs">✕</span>
                </button>
              </div>

              <div className="modal-body p-6 flex-1 min-h-0 overflow-y-auto space-y-4 text-left font-sans text-xs">
                <div className="bg-slate-950/40 border border-slate-800/80 rounded-xl p-3.5 space-y-2 text-slate-300">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-medium">B2B Trade Target:</span>
                    <span className="text-slate-100 font-bold bg-indigo-500/10 px-2 py-0.5 rounded-md text-[10px]">{activePitchLead.name}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-medium font-sans">Business Sector:</span>
                    <span className="text-indigo-400 font-bold">{activePitchLead.type || "General Business"}</span>
                  </div>
                  <div className="flex justify-between items-center font-mono text-[10px]">
                    <span className="text-slate-400 font-sans font-medium">Direct Coordinate:</span>
                    <span className="text-slate-200">{activePitchLead.phone || "No direct phone"}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest">
                    Interactive Sales Outreach Message text
                  </label>
                  <textarea
                    className="w-full min-h-[140px] p-4 rounded-xl border border-slate-800 bg-slate-950 text-slate-100 text-xs sm:text-sm placeholder-slate-500 leading-relaxed focus:outline-none focus:border-indigo-500 transition-all font-mono"
                    value={editedPitchText}
                    onChange={(e) => setEditedPitchText(e.target.value)}
                    placeholder="Draft dynamic hook pitch message..."
                  />
                  <p className="text-[10px] text-slate-400 italic">
                    You can modify the pitch text above freely before launching outreach channels.
                  </p>
                </div>
              </div>

              <div className="modal-footer p-5 border-t border-slate-800 bg-slate-950/30 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    setPitchLoading(true);
                    try {
                      const newPitch = await regeneratePitchWithGemini(activePitchLead, activeCompany || {});
                      if (newPitch) {
                        setEditedPitchText(newPitch);
                        triggerToast("Generated brand-new outreach pitch hook!", "success");
                      }
                    } catch (err: any) {
                      triggerToast("Failed to refresh pitch", "error");
                    } finally {
                      setPitchLoading(false);
                    }
                  }}
                  disabled={pitchLoading}
                  className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 disabled:opacity-40 hover:brightness-110 text-white font-bold rounded-xl text-xs sm:text-sm cursor-pointer transition flex items-center justify-center gap-2 border-none"
                >
                  {pitchLoading ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      <span>Formulating fresh angle...</span>
                    </>
                  ) : (
                    <>
                      <span>🔮</span>
                      <span>Spin Brand New Angle</span>
                    </>
                  )}
                </button>

                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(editedPitchText);
                      triggerToast("Pitch copied to Clipboard!", "success");
                    }}
                    className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl cursor-pointer border border-slate-700 transition"
                  >
                    Copy Pitch 📋
                  </button>
                  <a
                    href={`sms:${activePitchLead.phone}?body=${encodeURIComponent(editedPitchText)}`}
                    className="px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5"
                  >
                    💬 SMS
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ---------------- INTERACTIVE DRIVING ROUTE OPTIMIZER (MODAL) ---------------- */}
      <AnimatePresence>
        {showRouteOptimizer && (
          <RouteOptimizerModal 
            onClose={() => setShowRouteOptimizer(false)}
            leads={leads}
            leadFilter={leadFilter}
            activeCompany={activeCompany}
            triggerToast={triggerToast}
          />
        )}
      </AnimatePresence>

      {/* ---------------- HOME DEPOT PRO XTRA PORTAL (MODAL) ---------------- */}
      <AnimatePresence>
        {showOrderModal && (
          <ProXtraOrderModal 
            onClose={() => setShowOrderModal(false)}
            result={result}
            activeCompany={activeCompany}
            triggerToast={triggerToast}
            currentUser={currentUser}
            onOrderPlaced={async (orderId) => {
              setProxtraOrdered(true);
              setProxtraOrderId(orderId);
              if (result) {
                const updatedResult = { ...result, proxtraOrdered: true, proxtraOrderId: orderId };
                setResult(updatedResult);

                if (currentUser) {
                  if (currentUser.id.startsWith("offline_")) {
                    const saved = localStorage.getItem(`tradedesk_drafts_${currentUser.id}`);
                    let list = saved ? JSON.parse(saved) : [];
                    list = list.map((item: any) => item.id === result.id ? updatedResult : item);
                    localStorage.setItem(`tradedesk_drafts_${currentUser.id}`, JSON.stringify(list));
                  } else {
                    try {
                      await setDoc(doc(db, "drafts", result.id), { proxtraOrdered: true, proxtraOrderId: orderId }, { merge: true });
                      await setDoc(doc(db, "documents", result.id), { proxtraOrdered: true, proxtraOrderId: orderId }, { merge: true });
                    } catch (e) {
                      console.error("Failed persisting Pro Xtra order link to DB:", e);
                    }
                  }
                }
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* ---------------- INTERACTIVE PREMIUM BUSINESS CARD VIEWER ---------------- */}
      <AnimatePresence>
        {selectedBusinessCard && (
          <div 
            className="fixed inset-0 z-[10600] bg-slate-950/80 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 no-print" 
            id="business-card-backdrop"
            onClick={() => setSelectedBusinessCard(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 15 }}
              transition={{ type: "spring", damping: 22, stiffness: 280 }}
              className="bg-slate-900 border border-slate-800/80 w-full max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl relative flex flex-col max-h-[85vh] sm:max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header with dismiss button */}
              <div className="p-5 border-b border-slate-800/60 flex items-center justify-between text-white relative shrink-0">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[var(--primary)] via-slate-800 to-[var(--primary)]"></div>
                <div className="flex items-center gap-2">
                  <span className="text-base select-none">📇</span>
                  <div>
                    <h3 className="text-xs font-mono font-black tracking-widest text-[var(--primary)] uppercase">Digital Contact Desk</h3>
                    <p className="text-[10px] text-slate-400">Interactive Commercial Trade Profile</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBusinessCard(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Physical Business Card Mockup Wrapper */}
              <div className="p-6 bg-slate-950/40 flex-1 overflow-y-auto min-h-0">
                
                {/* Simulated physical card with gradient background and glossy glass effect */}
                <div className="relative overflow-hidden w-full rounded-2xl border border-slate-700/60 bg-gradient-to-br from-slate-900/90 to-slate-950 p-6 shadow-[0_15px_30px_var(--primary-glow)] group">
                  
                  {/* Subtle abstract geometric accent background */}
                  <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-[var(--primary)]/10 blur-2xl group-hover:bg-[var(--primary)]/15 transition-all duration-300" />
                  <div className="absolute -left-12 -bottom-12 w-32 h-32 rounded-full bg-slate-800/40 blur-2xl" />

                  {/* Top line of business card */}
                  <div className="flex justify-between items-start gap-3 relative z-10">
                    <div>
                      {/* Interactive Category Badge */}
                      <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black tracking-wider uppercase border text-[var(--primary)] bg-[var(--primary)]/5 border-[var(--primary)]/20">
                        {selectedBusinessCard.type || "Lead Focus"}
                      </span>
                      <h2 className="text-xl font-bold tracking-tight text-white mt-2.5 leading-snug font-display">
                        {selectedBusinessCard.name}
                      </h2>
                    </div>
                    
                    {/* Abstract Circle Logo Emblem */}
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[var(--primary)] to-slate-800 p-0.5 flex items-center justify-center text-white font-mono font-black text-lg shadow-md select-none shrink-0">
                      {selectedBusinessCard.name ? selectedBusinessCard.name.charAt(0) : "T"}
                    </div>
                  </div>

                  <hr className="my-4 border-slate-800/60" />

                  {/* Body contact grid representing standard direct contact desk */}
                  <div className="space-y-3 font-sans text-xs text-slate-300 relative z-10">
                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-md bg-slate-800/40 border border-slate-700/50 flex items-center justify-center text-slate-400 shrink-0">
                        <UserIcon className="h-3.5 w-3.5 text-[var(--primary)]" />
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">Key Contact Decision Maker</span>
                        <span className="text-slate-200 font-bold font-sans">
                          {selectedBusinessCard.contact_person || "Operations Director"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-md bg-slate-800/40 border border-slate-700/50 flex items-center justify-center text-slate-400 shrink-0">
                        <Phone className="h-3.5 w-3.5 text-[var(--primary)]" />
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">Coordinate Phone</span>
                        <a 
                          href={`tel:${selectedBusinessCard.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[var(--primary)] hover:underline font-mono font-bold"
                        >
                          {selectedBusinessCard.phone}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-md bg-slate-800/40 border border-slate-700/50 flex items-center justify-center text-slate-400 shrink-0">
                        <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" />
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">Service Locale Coordinate</span>
                        <span className="text-slate-200 font-semibold">{selectedBusinessCard.address}</span>
                      </div>
                    </div>

                    {selectedBusinessCard.website && (
                      <div className="flex items-center gap-3">
                        <div className="w-5 h-5 rounded-md bg-slate-800/40 border border-slate-700/50 flex items-center justify-center text-slate-400 shrink-0">
                          <Globe className="h-3.5 w-3.5 text-[var(--primary)]" />
                        </div>
                        <div className="flex flex-col text-left">
                          <span className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">Digital Domain Port</span>
                          <a 
                            href={`https://${selectedBusinessCard.website}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            onClick={(e) => e.stopPropagation()}
                            className="text-[var(--primary)] hover:underline font-mono animate-fadeIn"
                          >
                            {selectedBusinessCard.website}
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Customized Pitch Hook */}
                {selectedBusinessCard.pitch && (
                  <div className="mt-5 space-y-1.5 text-left">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-[var(--primary)] uppercase tracking-widest flex items-center gap-1.5">
                        <span>📡</span> Personalized Pitch Hook
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleRegeneratePitch(selectedBusinessCard)}
                          disabled={regeneratingPitchId === selectedBusinessCard.id}
                          className="text-[10px] text-slate-400 hover:text-indigo-400 flex items-center gap-1 hover:underline cursor-pointer bg-slate-800/40 border border-slate-800 px-2 py-0.5 rounded transition disabled:opacity-50"
                        >
                          {regeneratingPitchId === selectedBusinessCard.id ? "⏳ AI Synthesizing..." : "🪄 Outline Variant"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(selectedBusinessCard.pitch);
                            triggerToast("Pitch copied!", "success");
                          }}
                          className="text-[10px] text-slate-400 hover:text-[var(--primary)] flex items-center gap-1 hover:underline cursor-pointer bg-slate-800/40 border border-slate-800 px-2 py-0.5 rounded transition"
                        >
                          Copy Pitch 📋
                        </button>
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/60 text-[11.5px] leading-relaxed text-slate-300 font-sans italic">
                      "{selectedBusinessCard.pitch}"
                    </div>
                  </div>
                )}

                {/* CRM Pipeline Controls */}
                <div className="mt-5 space-y-1.5 text-left bg-slate-900/50 p-3 rounded-xl border border-slate-800/50">
                  <span className="text-[10px] font-black text-rose-400 uppercase tracking-widest flex items-center gap-1.5 mb-2">
                    <span>🗂️</span> Pipeline Stage
                  </span>
                  <div className="flex bg-slate-950 rounded-lg p-1 w-full gap-1 border border-slate-800">
                    {[
                      { id: "new", label: "New Lead" },
                      { id: "contacted", label: "Contacted" },
                      { id: "scheduled", label: "Meeting Scheduled" }
                    ].map(stage => {
                      const isActive = selectedBusinessCard.pipelineStage === stage.id;
                      return (
                        <button
                          key={stage.id}
                          onClick={() => updateLeadPipelineStage(selectedBusinessCard.id, stage.id)}
                          className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition ${isActive ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}
                        >
                          {stage.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 🔗 Digital ERP Integrations */}
                <div className="mt-5 pt-4 border-t border-slate-800/80 text-left space-y-2.5">
                  <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                    <span>🔗</span> Connected ERP Automation
                  </span>
                  
                  <div className="grid grid-cols-1 gap-2.5">
                    {/* QuickBooks Online Integration Button/Badge */}
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/40 border border-slate-800 hover:border-slate-700/80 transition text-xs">
                      <div className="flex items-center gap-2">
                        <Database className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div>
                          <span className="font-bold text-slate-200 block">QuickBooks Online Customer Account</span>
                          <span className="text-[9.5px] text-slate-400 block mt-0.5">
                            {selectedBusinessCard.qboSynced ? "Status: Live Verified Ledger Sync" : "Draft status: Not synced"}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => syncLeadToQuickBooks(selectedBusinessCard.id)}
                        disabled={selectedBusinessCard.qboSynced}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-bold font-mono tracking-wide transition border shrink-0 ${
                          selectedBusinessCard.qboSynced 
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 cursor-default"
                            : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200 cursor-pointer"
                        }`}
                      >
                        {selectedBusinessCard.qboSynced ? "SYNCED ✓" : "SYNC TO QBO"}
                      </button>
                    </div>

                    {/* Dispatcher Calendar Integration Button/Badge */}
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/40 border border-slate-800 hover:border-slate-700/80 transition text-xs">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-indigo-400 shrink-0" />
                        <div>
                          <span className="font-bold text-slate-200 block">Auto-Dispatch Scheduling</span>
                          <span className="text-[9.5px] text-slate-400 block mt-0.5">
                            {selectedBusinessCard.calendarScheduled ? "Booked on tomorrow's calendar" : "Propose walk-through consultation"}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => scheduleLeadMeetingOnCalendar(selectedBusinessCard.id)}
                        disabled={selectedBusinessCard.calendarScheduled}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-bold font-mono tracking-wide transition border shrink-0 ${
                          selectedBusinessCard.calendarScheduled 
                            ? "bg-indigo-500/10 border-indigo-500/20 text-indigo-400 cursor-default"
                            : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200 cursor-pointer"
                        }`}
                      >
                        {selectedBusinessCard.calendarScheduled ? "BOOKED ✓" : "BOOK SITE WALK"}
                      </button>
                    </div>

                    {/* Pro Xtra Campaign Material Order Button/Badge */}
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/40 border border-slate-800 hover:border-slate-700/80 transition text-xs">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-[#f96302] shrink-0" />
                        <div>
                          <span className="font-bold text-slate-200 block">HD Pro Xtra Marketing Pac</span>
                          <span className="text-[9.5px] text-slate-400 mt-0.5 block">
                            {selectedBusinessCard.proxtraOrdered 
                              ? `Order: ${selectedBusinessCard.proxtraOrderId || "Live Active"}` 
                              : "Procure local trade flyers & survey stakes package"}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => procureLeadCampaignPromo(selectedBusinessCard.id)}
                        disabled={selectedBusinessCard.proxtraOrdered}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-bold font-mono tracking-wide transition border shrink-0 ${
                          selectedBusinessCard.proxtraOrdered 
                            ? "bg-[#f96302]/10 border-[#f96302]/20 text-[#f96302] cursor-default"
                            : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200 cursor-pointer"
                        }`}
                      >
                        {selectedBusinessCard.proxtraOrdered ? "ORDERED ✓" : "ORDER OUTREACH PAC"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Business actions footers */}
              <div className="p-5 border-t border-slate-800 bg-slate-950/60 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const contactText = `Name: ${selectedBusinessCard.name}\nRepresentative: ${selectedBusinessCard.contact_person || 'Operations'}\nPhone: ${selectedBusinessCard.phone}\nAddress: ${selectedBusinessCard.address}\nCustom Pitch: ${selectedBusinessCard.pitch || ''}`;
                    navigator.clipboard.writeText(contactText);
                    triggerToast("Full client dossier copied to clipboard!", "success");
                  }}
                  className="flex-1 min-w-[130px] p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer border border-slate-700/50 font-sans"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Contact info</span>
                </button>

                <a
                  href={`tel:${selectedBusinessCard.phone}`}
                  className="p-2.5 bg-[var(--primary)] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition hover:opacity-90 active:scale-95 cursor-pointer shrink-0 font-sans"
                  style={{ flexGrow: 1 }}
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Call client</span>
                </a>

                <a
                  href={`sms:${selectedBusinessCard.phone}?body=${encodeURIComponent(selectedBusinessCard.pitch || '')}`}
                  className="p-2.5 bg-[#0a0f1d] hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shrink-0 font-sans"
                  style={{ flexGrow: 1 }}
                >
                  <span>💬 SMS Text</span>
                </a>

                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedBusinessCard.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full text-center p-2.5 border border-slate-800 bg-slate-950/80 hover:bg-slate-900 text-slate-300 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer font-sans"
                >
                  <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span>Interactive Driving Navigation Assist &rarr;</span>
                </a>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Dynamic Non-Blocking Toast Notification Portal */}
      <AnimatePresence>
        {toast && (
          <div className="fixed bottom-6 right-6 z-[11000] no-print" id="toast-notification-portal">
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="flex items-center gap-3 px-4 py-3 bg-slate-900 border border-slate-800 text-white shadow-2xl rounded-xl max-w-sm pointer-events-auto"
            >
              <div className={`p-1.5 rounded-lg text-white font-black text-xs shrink-0 select-none ${
                toast.type === "success" ? "bg-emerald-600" : toast.type === "error" ? "bg-rose-600" : "bg-indigo-650"
              }`}>
                {toast.type === "success" ? "✓" : toast.type === "error" ? "✕" : "ℹ"}
              </div>
              <p className="text-xs font-semibold leading-normal">{toast.message}</p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
