import React, { useState } from "react";
import { 
  Sparkles, 
  Mail, 
  Lock, 
  User as UserIcon, 
  Briefcase, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  AlertCircle,
  CheckCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { User, CompanyTenant } from "../types";
import { auth, db, firebase } from "../firebase";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup
} from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";

interface AuthScreenProps {
  onLoginSuccess: (user: User) => void;
}

const TRADES_OPTIONS = [
  { id: "plumbing", name: "🚰 Plumbing & HVAC" },
  { id: "electrical", name: "⚡ Electrical solutions" },
  { id: "carpentry", name: "🪵 Carpentry & Framing" },
  { id: "masonry", name: "🧱 Masonry & Stone" },
  { id: "general", name: "🛠️ General Contracting" }
];

export default function AuthScreen({ onLoginSuccess }: AuthScreenProps) {
  const [isSignUp, setIsSignUp] = useState<boolean>(false);
  const [email, setEmail] = useState<string>("");
  const [name, setName] = useState<string>("");
  const [selectedTrade, setSelectedTrade] = useState<string>("general");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [role, setRole] = useState<"Business Owner" | "Team Member">("Business Owner");
  const [inviteCode, setInviteCode] = useState<string>("");
  const [businessName, setBusinessName] = useState<string>("");
  const [businessPhone, setBusinessPhone] = useState<string>("");
  const [businessAddress, setBusinessAddress] = useState<string>("");
  
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form handler for signing in or signing up
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    // Basic Validations
    if (!email.trim() || !password) {
      setErrorMessage("Please fill out all required fields.");
      return;
    }

    if (isSignUp && !name.trim()) {
      setErrorMessage("Name is required to register a contractor profile.");
      return;
    }

    if (isSignUp && role === "Team Member" && !inviteCode.trim()) {
      setErrorMessage("Workspace Invite Code is required for Team Members to join an active tenant.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    setIsLoading(true);

    try {
      if (isSignUp) {
        // Register new user on Firebase Auth
        const credentials = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
        const userId = credentials.user.uid;

        // Determine company ID
        let computedCompanyId = "";
        if (role === "Business Owner") {
          computedCompanyId = "tenant_" + Date.now();
          
          let brandIcon = "🛠️";
          let brandColor: "sky" | "amber" | "emerald" | "rose" | "indigo" = "indigo";
          if (selectedTrade === "plumbing") {
            brandIcon = "🚰";
            brandColor = "sky";
          } else if (selectedTrade === "electrical") {
            brandIcon = "⚡";
            brandColor = "amber";
          } else if (selectedTrade === "carpentry") {
            brandIcon = "🪵";
            brandColor = "emerald";
          } else if (selectedTrade === "masonry") {
            brandIcon = "🧱";
            brandColor = "rose";
          }

          const finalBusinessName = businessName.trim() || `${name.trim()}'s Contracting`;
          const finalPhone = businessPhone.trim() || "(555) 0100";
          const finalAddress = businessAddress.trim() || "123 Main Street";

          // Generate active tenant entry in "companies"
          const newCompany: CompanyTenant = {
            id: computedCompanyId,
            name: finalBusinessName,
            tagline: `Quality ${selectedTrade.charAt(0).toUpperCase() + selectedTrade.slice(1)} Pro Services`,
            phone: finalPhone,
            email: email.trim().toLowerCase(),
            address: finalAddress,
            primaryColor: brandColor,
            icon: brandIcon,
            laborRate: 110,
            stripeConnected: false,
            ownerId: userId,
            createdAt: new Date().toISOString()
          };
          await setDoc(doc(db, "companies", computedCompanyId), newCompany);
        } else {
          computedCompanyId = inviteCode.trim();
          // Verify that the company actually exists!
          const compRef = doc(db, "companies", computedCompanyId);
          const compSnap = await getDoc(compRef);
          if (!compSnap.exists()) {
            throw new Error(`The workspace with Invite Code "${computedCompanyId}" was not found. Please double-check the Invite Code.`);
          }
        }

        // Register new user on Firestore
        const newUser: User = {
          id: userId,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          trade: selectedTrade,
          role: role,
          companyId: computedCompanyId,
          createdAt: new Date().toISOString()
        };

        await setDoc(doc(db, "users", userId), newUser);

        // Immediately load history
        loadWorkspaceHistory(userId);

        setSuccessMessage("Account created successfully! Preparing workspace...");
        
        setTimeout(() => {
          setIsLoading(false);
          onLoginSuccess(newUser);
        }, 1000);

      } else {
        // Sign In check with Firebase Auth
        const credentials = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
        const userId = credentials.user.uid;

        // Fetch companion Firestore profile, or write fallback profile if offline / newly imported
        const docRef = doc(db, "users", userId);
        const docSnap = await getDoc(docRef);
        
        let userSession: User;

        if (docSnap.exists()) {
          const profile = docSnap.data();
          userSession = {
            id: userId,
            name: profile.name || "Trade Pro",
            email: profile.email || email.trim().toLowerCase(),
            trade: profile.trade || "general",
            role: profile.role || "Business Owner",
            companyId: profile.companyId || `tenant_general`,
            createdAt: profile.createdAt || new Date().toISOString()
          };
        } else {
          // If Firestore is empty, auto-create matching user profile
          const initialCompanyId = `tenant_${userId}_general`;
          userSession = {
            id: userId,
            name: credentials.user.displayName || "Trade Pro",
            email: email.trim().toLowerCase(),
            trade: "general",
            role: "Business Owner",
            companyId: initialCompanyId,
            createdAt: new Date().toISOString()
          };
          await setDoc(docRef, userSession, { merge: true });
          
          const newCompany: CompanyTenant = {
            id: initialCompanyId,
            name: `${userSession.name}'s Contracting`,
            tagline: "Quality Services",
            phone: "(555) 0100",
            email: userSession.email,
            address: "123 Main Street",
            primaryColor: "indigo",
            icon: "Briefcase",
            laborRate: 110,
            stripeConnected: false,
            ownerId: userId,
            createdAt: new Date().toISOString()
          };
          await setDoc(doc(db, "companies", initialCompanyId), newCompany, { merge: true });
        }

        // Immediately load history
        loadWorkspaceHistory(userId);

        setSuccessMessage("Sign in successful! Entering workspace...");
        setTimeout(() => {
          setIsLoading(false);
          onLoginSuccess(userSession);
        }, 1000);
      }

    } catch (err: any) {
      console.error("Auth Failure:", err);
      let readableMsg = "Authentication failed. ";
      if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        readableMsg += "Please verify your email and password.";
      } else if (err.code === "auth/email-already-in-use") {
        readableMsg += "This email address is already registered.";
      } else if (err.code === "auth/weak-password") {
        readableMsg += "The password provided is too weak.";
      } else {
        readableMsg += err.message || String(err);
      }
      setErrorMessage(readableMsg);
      setIsLoading(false);
    }
  };

  // Google Provider Authenticators Flow
  const handleGoogleSignIn = async () => {
    setEmail("");
    setPassword("");
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      const credentials = await signInWithPopup(auth, provider);
      const userId = credentials.user.uid;

      // Fetch companion Firestore profile, or write fallback profile
      const docRef = doc(db, "users", userId);
      const docSnap = await getDoc(docRef);
      
      let userSession: User;

      if (docSnap.exists()) {
        const profile = docSnap.data();
        userSession = {
          id: userId,
          name: profile.name || credentials.user.displayName || "Google User",
          email: profile.email || credentials.user.email || "",
          trade: profile.trade || "general",
          role: profile.role || "Business Owner",
          companyId: profile.companyId || `tenant_general`,
          createdAt: profile.createdAt || new Date().toISOString()
        };
      } else {
        const resolvedCompanyId = (isSignUp && role === "Team Member" && inviteCode.trim() !== "")
          ? inviteCode.trim()
          : `tenant_${userId}_${selectedTrade || "general"}`;
          
        userSession = {
          id: userId,
          name: name || credentials.user.displayName || "Google User",
          email: credentials.user.email || "",
          trade: selectedTrade || "general",
          role: role || "Business Owner",
          companyId: resolvedCompanyId,
          createdAt: new Date().toISOString()
        };
        await setDoc(docRef, userSession, { merge: true });
        
        if (!isSignUp || role === "Business Owner") {
          const newCompany: CompanyTenant = {
            id: resolvedCompanyId,
            name: businessName || `${userSession.name}'s Contracting`,
            tagline: "Quality Services",
            phone: businessPhone || "(555) 0100",
            email: userSession.email,
            address: businessAddress || "123 Main Street",
            primaryColor: "indigo",
            icon: "Briefcase",
            laborRate: 110,
            stripeConnected: false,
            ownerId: userId,
            createdAt: new Date().toISOString()
          };
          await setDoc(doc(db, "companies", resolvedCompanyId), newCompany, { merge: true });
        }
      }

      // Immediately load history
      loadWorkspaceHistory(userId);

      setSuccessMessage("Google authentication successful! Entering workspace...");
      setTimeout(() => {
        setIsLoading(false);
        onLoginSuccess(userSession);
      }, 1000);

    } catch (err: any) {
      console.error("Google Auth Failure:", err);
      let readableMsg = "Google Sign-In failed. ";
      if (err.code === "auth/popup-blocked") {
        readableMsg += "Please allow popups for this site or try logging in via another method.";
      } else {
        readableMsg += err.message || String(err);
      }
      setErrorMessage(readableMsg);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden px-4 sm:px-6" style={{ background: "var(--bg-color)" }}>
      
      {/* Absolute decorative workspace icons subtly floating in the background */}
      <div className="absolute top-10 left-10 text-slate-800/60 text-6xl select-none font-bold hidden md:block">🛠️</div>
      <div className="absolute bottom-20 left-16 text-slate-800/60 text-7xl select-none font-bold hidden lg:block">⚡</div>
      <div className="absolute top-24 right-24 text-slate-800/60 text-6xl select-none font-bold hidden lg:block">🚰</div>
      <div className="absolute bottom-10 right-10 text-slate-800/60 text-7xl select-none font-bold hidden md:block">🪵</div>

      {/* Modern Centered Card layout with subtle shadows */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }} 
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-2xl w-full max-w-md shadow-xl overflow-hidden relative"
        style={{ background: "var(--bg-card)", border: "1px solid var(--glass-border, #1E2D3D)" }}
      >
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-950 via-indigo-600 to-indigo-950"></div>
        
        {/* Card Header & Brand Identifier */}
        <div className="p-6 sm:p-8 pb-4 text-center">
          <div className="inline-flex items-center justify-center bg-indigo-600 text-white p-2.5 rounded-xl shadow-md mb-3">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-black tracking-tight animate-fadeIn" style={{ color: "var(--text-hi)" }}>
            TradeDesk
          </h1>
          <p className="text-xs font-medium tracking-wide mt-1 uppercase" style={{ color: "var(--text-muted)" }}>
            Multi-Tenant Contractor Suite
          </p>
        </div>

        {/* Custom Segmented Switcher / Tabs Toggle */}
        <div className="px-6 sm:px-8">
          <div className="p-1 rounded-xl flex items-center relative gap-1" style={{ background: "var(--bg-raise)", border: "1px solid var(--glass-border, #1E2D3D)" }}>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(false);
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all duration-300 z-10 relative text-center ${
                !isSignUp ? "text-white shadow-sm" : "hover:text-white"
              }`}
              style={{ background: !isSignUp ? "rgba(99, 102, 241, 0.2)" : "transparent", color: !isSignUp ? "#c7d2fe" : "var(--text-muted)", border: !isSignUp ? "1px solid rgba(99, 102, 241, 0.4)" : "1px solid transparent" }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all duration-300 z-10 relative text-center ${
                isSignUp ? "text-white shadow-sm" : "hover:text-white"
              }`}
              style={{ background: isSignUp ? "rgba(99, 102, 241, 0.2)" : "transparent", color: isSignUp ? "#c7d2fe" : "var(--text-muted)", border: isSignUp ? "1px solid rgba(99, 102, 241, 0.4)" : "1px solid transparent" }}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* Card Body & Input forms */}
        <div className="p-6 sm:p-8">
          <form onSubmit={handleAuth} className="space-y-4">
            
            <AnimatePresence mode="popLayout">
              {/* Conditional Form Register elements */}
              {isSignUp && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -10 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-4"
                >
                  {/* Full Name field */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wide mb-1.5" style={{ color: "var(--text-muted)" }}>
                      Full Name
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none" style={{ color: "var(--text-muted)" }}>
                        <UserIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="text"
                        placeholder="John Doe"
                        className="w-full pl-10 pr-4 py-2 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all text-sm shadow-sm"
                        style={{ background: "var(--bg-raise)", border: "1px solid var(--glass-border, #1E2D3D)", color: "var(--text-hi)" }}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Contractor Level Role segment option */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wide mb-1.5" style={{ color: "var(--text-muted)" }}>
                      Company Role
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRole("Business Owner")}
                        className={`py-1.5 text-xs font-semibold rounded-lg text-center cursor-pointer transition-all border`}
                        style={{
                          background: role === "Business Owner" ? "rgba(99, 102, 241, 0.2)" : "var(--bg-raise)",
                          borderColor: role === "Business Owner" ? "rgba(99, 102, 241, 0.4)" : "var(--glass-border, #1E2D3D)",
                          color: role === "Business Owner" ? "var(--text-hi)" : "var(--text-muted)"
                        }}
                      >
                        Business Owner
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole("Team Member")}
                        className={`py-1.5 text-xs font-semibold rounded-lg text-center cursor-pointer transition-all border`}
                        style={{
                          background: role === "Team Member" ? "rgba(99, 102, 241, 0.2)" : "var(--bg-raise)",
                          borderColor: role === "Team Member" ? "rgba(99, 102, 241, 0.4)" : "var(--glass-border, #1E2D3D)",
                          color: role === "Team Member" ? "var(--text-hi)" : "var(--text-muted)"
                        }}
                      >
                        Team Member
                      </button>
                    </div>
                  </div>

                  {/* Invite Code field (Only for Team Members joining a workspace) */}
                  {role === "Team Member" ? (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-1.5"
                    >
                      <label className="block text-[10px] font-bold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                        Workspace Invite Code
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none" style={{ color: "var(--text-muted)" }}>
                          <Briefcase className="h-4 w-4" />
                        </div>
                        <input
                          type="text"
                          placeholder="e.g. tenant_171569424..."
                          className="w-full pl-10 pr-4 py-2 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all text-sm font-mono shadow-sm"
                          style={{ background: "var(--bg-raise)", border: "1px solid var(--glass-border, #1E2D3D)", color: "var(--text-hi)" }}
                          value={inviteCode}
                          onChange={(e) => setInviteCode(e.target.value)}
                        />
                      </div>
                    </motion.div>
                  ) : (
                    /* Trade Selector (Only for Business Owners registering a tenant) */
                    <div className="space-y-3">
                      <motion.div
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-1.5"
                      >
                        <label className="block text-[10px] font-bold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                          Primary Trade / Specialization
                        </label>
                        <select
                          className="w-full px-3 py-2 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-medium text-xs shadow-sm cursor-pointer"
                          style={{ background: "var(--bg-raise)", border: "1px solid var(--glass-border, #1E2D3D)", color: "var(--text-hi)" }}
                          value={selectedTrade}
                          onChange={(e) => setSelectedTrade(e.target.value)}
                        >
                          {TRADES_OPTIONS.map(opt => (
                            <option key={opt.id} value={opt.id} style={{ background: "var(--bg-card)", color: "var(--text-hi)" }}>{opt.name}</option>
                          ))}
                        </select>
                      </motion.div>

                      {/* Business Branding details input form */}
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-3 rounded-xl space-y-2.5"
                        style={{ background: "var(--bg-raise)", border: "1px solid var(--glass-border, #1E2D3D)" }}
                      >
                        <span className="block text-[10px] font-black uppercase tracking-wider pb-1" style={{ color: "var(--text-muted)", borderBottom: "1px solid var(--glass-border, #1E2D3D)" }}>
                          🏢 Business Profile Details (Optional)
                        </span>

                        <div className="space-y-2">
                          <div>
                            <label className="block text-[9px] font-bold uppercase tracking-wide mb-1" style={{ color: "var(--text-muted)" }}>
                              Business Name
                            </label>
                            <input
                              type="text"
                              placeholder={name ? `${name.trim()}'s Contracting` : "Apex Contracting"}
                              className="w-full px-2.5 py-1.5 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none text-xs shadow-sm"
                              style={{ background: "var(--bg-card)", border: "1px solid var(--glass-border, #1E2D3D)", color: "var(--text-hi)" }}
                              value={businessName}
                              onChange={(e) => setBusinessName(e.target.value)}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[9px] font-bold uppercase tracking-wide mb-1" style={{ color: "var(--text-muted)" }}>
                                Business Phone
                              </label>
                              <input
                                type="text"
                                placeholder="(555) 0100"
                                className="w-full px-2.5 py-1.5 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none text-xs font-mono shadow-sm"
                                style={{ background: "var(--bg-card)", border: "1px solid var(--glass-border, #1E2D3D)", color: "var(--text-hi)" }}
                                value={businessPhone}
                                onChange={(e) => setBusinessPhone(e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-bold uppercase tracking-wide mb-1" style={{ color: "var(--text-muted)" }}>
                                Business Address
                              </label>
                              <input
                                type="text"
                                placeholder="123 Main Street"
                                className="w-full px-2.5 py-1.5 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none text-xs shadow-sm"
                                style={{ background: "var(--bg-card)", border: "1px solid var(--glass-border, #1E2D3D)", color: "var(--text-hi)" }}
                                value={businessAddress}
                                onChange={(e) => setBusinessAddress(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Email Field always active */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wide mb-1.5" style={{ color: "var(--text-muted)" }}>
                Business Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none" style={{ color: "var(--text-muted)" }}>
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  type="email"
                  placeholder="contractor@example.com"
                  className="w-full pl-10 pr-4 py-2 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all text-sm shadow-sm"
                  style={{ background: "var(--bg-raise)", border: "1px solid var(--glass-border, #1E2D3D)", color: "var(--text-hi)" }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            {/* Password Field always active */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wide mb-1.5" style={{ color: "var(--text-muted)" }}>
                Secure Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none" style={{ color: "var(--text-muted)" }}>
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all text-sm shadow-sm"
                  style={{ background: "var(--bg-raise)", border: "1px solid var(--glass-border, #1E2D3D)", color: "var(--text-hi)" }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center hover:opacity-80 cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Feedback Alerts for authentication progress / failures */}
            <AnimatePresence mode="popLayout">
              {errorMessage && (
                <motion.div
                  key="auth-error-block"
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="p-3 rounded-xl text-xs flex items-center gap-2"
                  style={{ background: "var(--red-dim)", border: "1px solid var(--red)", color: "#fca5a5" }}
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </motion.div>
              )}

              {successMessage && (
                <motion.div
                  key="auth-success-block"
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="p-3 rounded-xl text-xs flex items-center gap-2"
                  style={{ background: "var(--green-dim)", border: "1px solid var(--green)", color: "#6ee7b7" }}
                >
                  <CheckCircle className="h-4 w-4 shrink-0" />
                  <span>{successMessage}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main Action Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full font-bold py-2.5 rounded-xl text-sm transition-all shadow-sm cursor-pointer flex items-center justify-center gap-2 select-none hover:brightness-110 ${
                isLoading ? "opacity-75 cursor-wait" : ""
              }`}
              style={{ background: "var(--primary, #6366F1)", color: "white", border: "none" }}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Processing...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-1.5 w-full">
                  <span>{isSignUp ? "Create Account" : "Secure Sign In"}</span>
                  <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </button>
          </form>

          {/* Social Sign In Separator */}
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t" style={{ borderColor: "var(--glass-border, #1E2D3D)" }}></div>
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-bold">
              <span className="px-2.5" style={{ background: "var(--bg-card)", color: "var(--text-muted)" }}>Or continue with</span>
            </div>
          </div>

          <div className="space-y-2.5">
            {/* Google Sign In option */}
            <button
              type="button"
              disabled={isLoading}
              onClick={handleGoogleSignIn}
              className="w-full font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2.5 active:scale-95 duration-150 cursor-pointer hover:bg-white/5 transition"
              style={{ background: "var(--bg-raise)", color: "var(--text-hi)", border: "1px solid var(--glass-border, #1E2D3D)" }}
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
              </svg>
              <span>Connect with Google Access</span>
            </button>
          </div>
        </div>

        {/* Footer info lockups */}
        <div className="px-6 py-4 text-center" style={{ background: "rgba(10, 14, 20, 0.4)", borderTop: "1px solid var(--glass-border, #1E2D3D)" }}>
          <p className="text-[10px] leading-normal" style={{ color: "var(--text-muted)" }}>
            By accessing this trade portal, you authorize state-certified workspace storage rules and real-time database syncing.
          </p>
        </div>
      </motion.div>
    </div>
  );
}

export function loadWorkspaceHistory(userId?: string) {
  const user = firebase.auth().currentUser;
  const targetId = userId || user?.uid || auth.currentUser?.uid;
  if (!targetId) return;

  const draftsContainer = document.getElementById('drafts-container');
  if (!draftsContainer) {
    // If element is not yet in DOM, retry after 100ms
    setTimeout(() => {
      loadWorkspaceHistory(targetId);
    }, 100);
    return;
  }
  
  draftsContainer.innerHTML = '<p style="text-align:center; color:#64748b; padding: 20px;">Loading workspace...</p>';

  // Support local offline users gracefully without contacting the server
  if (targetId.startsWith("offline_")) {
    const saved = localStorage.getItem(`tradedesk_drafts_${targetId}`);
    let localDrafts: any[] = [];
    if (saved) {
      try {
        localDrafts = JSON.parse(saved);
      } catch (e) {
        console.error("Failed loading local drafts for UI:", e);
      }
    }
    
    if (localDrafts.length === 0) {
      draftsContainer.innerHTML = `
        <div style="text-align: center; padding: 40px 20px; background: #111720; border-radius: 12px; border: 1px dashed #1E2D3D;">
          <p style="font-weight: 600; color: #EFF6FF;">Workspace output is empty</p>
          <p style="font-size: 13px; color: #94A3B8; margin-top: 8px;">Record a voice note above to generate your first document.</p>
        </div>
      `;
      return;
    }

    let historyHTML = '';
    localDrafts.forEach((draft: any, idx: number) => {
      const dateString = draft.timestamp || 'Just now';
      const staggerClass = idx < 6 ? `stagger-${idx + 1}` : '';
      historyHTML += `
        <div style="padding: 16px; border: 1px solid #1E2D3D; border-radius: 12px; margin-bottom: 12px; background: #111720; cursor: pointer; transform-style: preserve-3d; backface-visibility: hidden;" class="hover:bg-[#1A2133] hover:border-indigo-500/50 hover:scale-[1.01] hover:shadow-[0_0_15px_rgba(99,102,241,0.15)] active:scale-[0.99] transition-all duration-300 animate-fadeIn ${staggerClass}" onclick="loadDraft('${draft.id}')">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="background: rgba(99, 102, 241, 0.15); color: #6366F1; padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: bold; text-transform: uppercase;">
              ${draft.detected_task || draft.documentType || 'Draft'}
            </span>
            <span style="font-size: 14px; font-weight: bold; color: #3B82F6;">$${(draft.total_cost || draft.totalCost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <p style="font-weight: 600; font-size: 14px; color: #EFF6FF; margin-bottom: 4px;">${draft.title || "Untitled Draft"}</p>
          <p style="font-size: 12px; color: #94A3B8;">Created: ${dateString}</p>
        </div>
      `;
    });
    draftsContainer.innerHTML = historyHTML;
    return;
  }

  // Fetch the user's companyId
  const dbCompat = firebase.firestore();
  dbCompat.collection('users').doc(targetId).get().then((userDoc) => {
    if (!userDoc.exists) {
      // If user document does not exist yet, show standard empty state
      draftsContainer.innerHTML = `
        <div style="text-align: center; padding: 40px 20px; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1;">
          <p style="font-weight: 600; color: #475569;">Workspace output is empty</p>
          <p style="font-size: 14px; color: #64748b; margin-top: 8px;">Record a voice note above to generate your first document.</p>
        </div>
      `;
      return;
    }
    const companyId = userDoc.data()?.companyId;

    // Set up a real-time listener for their specific company documents
    dbCompat.collection('documents')
      .where('companyId', '==', companyId)
      .orderBy('createdAt', 'desc')
      .onSnapshot((querySnapshot) => {
        
         // Handle the "Brand New User" empty state
        if (querySnapshot.empty) {
          draftsContainer.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; background: #111720; border-radius: 12px; border: 1px dashed #1E2D3D;">
              <p style="font-weight: 600; color: #EFF6FF;">Workspace output is empty</p>
              <p style="font-size: 13px; color: #94A3B8; margin-top: 8px;">Record a voice note above to generate your first document.</p>
            </div>
          `;
          return;
        }

        // Populate actual data if they have history
        let historyHTML = '';
        let docIndex = 0;
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          const dateString = data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate().toLocaleDateString() : new Date(data.createdAt).toLocaleDateString()) : 'Just now';
          const staggerClass = docIndex < 6 ? `stagger-${docIndex + 1}` : '';
          docIndex++;
          
          historyHTML += `
            <div style="padding: 16px; border: 1px solid #1E2D3D; border-radius: 12px; margin-bottom: 12px; background: #111720; cursor: pointer; transform-style: preserve-3d; backface-visibility: hidden;" class="hover:bg-[#1A2133] hover:border-indigo-500/50 hover:scale-[1.01] hover:shadow-[0_0_15px_rgba(99,102,241,0.15)] active:scale-[0.99] transition-all duration-300 animate-fadeIn ${staggerClass}" onclick="loadDraft('${doc.id}')">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <span style="background: rgba(99, 102, 241, 0.15); color: #6366F1; padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: bold; text-transform: uppercase;">
                  ${data.documentType || 'Draft'}
                </span>
                <span style="font-size: 14px; font-weight: bold; color: #3B82F6;">$${(data.totalCost || data.total_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <p style="font-weight: 600; font-size: 14px; color: #EFF6FF; margin-bottom: 4px;">${data.title || "Untitled Draft"}</p>
              <p style="font-size: 12px; color: #94A3B8;">Created: ${dateString}</p>
            </div>
          `;
        });
        
        draftsContainer.innerHTML = historyHTML;
        
      }, (error) => {
        console.error("Error loading history onSnapshot: ", error);
        if (draftsContainer && (!draftsContainer.innerHTML || draftsContainer.innerHTML.includes("Loading"))) {
          draftsContainer.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; background: #fffbef; border-radius: 8px; border: 1px dashed #d97706; color: #b45309;" id="offline-history-notice">
              <p style="font-weight: 600;">You are currently offline</p>
              <p style="font-size: 12px; margin-top: 8px;">Workspace document history is temporarily unavailable. Local templates and calculations remain fully functional.</p>
            </div>
          `;
        }
      });
  }).catch((error) => {
    console.warn("Gracefully handled offline/connection state during history fetch: ", error);
    if (draftsContainer && (!draftsContainer.innerHTML || draftsContainer.innerHTML.includes("Loading"))) {
      draftsContainer.innerHTML = `
        <div style="text-align: center; padding: 40px 20px; background: #fffbef; border-radius: 8px; border: 1px dashed #d97706; color: #b45309;" id="offline-history-notice">
          <p style="font-weight: 600;">You are currently offline</p>
          <p style="font-size: 12px; margin-top: 8px;">Workspace document history is temporarily unavailable. Local templates and calculations remain fully functional.</p>
        </div>
      `;
    }
  });
}

if (typeof window !== "undefined") {
  (window as any).loadWorkspaceHistory = loadWorkspaceHistory;
}
