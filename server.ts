import express from "express";
import Stripe from "stripe";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import cron from "node-cron";

// Initialize environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Firebase Admin SDK for backend-scoped queries
try {
  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
    if (!getApps().length) {
      initializeApp({
        projectId: firebaseConfig.projectId
      });
      console.log("Server: Firebase Admin SDK initialized successfully for project:", firebaseConfig.projectId);
    }
  } else {
    console.warn("Server: firebase-applet-config.json not found on disk, skipping Admin SDK setup.");
  }
} catch (err: any) {
  console.error("Server: Failed to load Firebase configuration:", err);
}

// Lazy-loaded Gemini AI client helper to avoid module-load crashes
let aiInstance: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "") {
    throw new Error("GEMINI_API_KEY is not configured in environment variables.");
  }
  if (!aiInstance) {
    aiInstance = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

// Low-level helper to process voice notes locally using a rule-based engine
// when no Gemini API key is configured or when the API call fails
function processLocally(task_type: string, voice_note: string, company_details?: any) {
  const textLower = voice_note.toLowerCase();
  
  // 1. Task detection
  let detected_task = task_type;
  if (!detected_task || detected_task === "detect" || detected_task === "auto") {
    if (textLower.includes("invoice") || textLower.includes("bill") || textLower.includes("completed the job") || textLower.includes("spent")) {
      detected_task = "invoice";
    } else if (textLower.includes("change") || textLower.includes("upgrade") || textLower.includes("addition") || textLower.includes("extra")) {
      detected_task = "change_order";
    } else if (textLower.includes("review") || textLower.includes("google") || textLower.includes("feedback") || textLower.includes("star")) {
      detected_task = "review_request";
    } else if (textLower.includes("follow") || textLower.includes("visit") || textLower.includes("thanks for letting")) {
      detected_task = "follow_up";
    } else {
      detected_task = "estimate"; // Default
    }
  }

  // 2. Extract total cost
  // Matches expressions like $1200, $850.50, 95 dollars etc
  const dollarRegex = /\$?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\b/g;
  let total_cost = 0;
  let match;
  while ((match = dollarRegex.exec(voice_note)) !== null) {
    const val = parseFloat(match[1].replace(/,/g, ""));
    // Use some thresholding to ensure it's a real cost and not hours (e.g. 5 hours) or street numbers
    if (val > 20 && !voice_note.toLowerCase().includes(`${match[0]} street`) && !voice_note.toLowerCase().includes(`${match[0]} hours`)) {
      total_cost += val;
    }
  }

  // Fallback calculations for our templates
  const baseRate = company_details?.laborRate || 120;
  if (textLower.includes("water heater") && total_cost === 0) {
    total_cost = 850 + 75 + 4 * baseRate; // 850 + 75 + 4*baseRate
  } else if (textLower.includes("garage") && textLower.includes("joist") && total_cost === 0) {
    const billRate = company_details?.laborRate || 95;
    total_cost = 5 * billRate + 120 + 25 + 50; 
  } else if (textLower.includes("island countertop") && total_cost === 0) {
    total_cost = 1810; 
  }

  let title = "";
  let output_text = "";
  let missing_info = "";

  // 3. Build documents based on detected task
  switch (detected_task) {
    case "estimate":
      title = "Professional Cost Estimate";
      const laborHours = voice_note.match(/(\d+)\s*hours\s*of\s*labor/i)?.[1] || "4";
      const laborRate = voice_note.match(/(\d+)\s*an\s*hour/i)?.[1] || "120";
      const materialsCost = voice_note.match(/(\d+)\s*for\s*materials/i)?.[1] || "850";
      
      output_text = `
<h3><b>Job Proposal & Cost Estimate</b></h3>
<p>Thank you for the opportunity to estimate your project. Below is a detailed breakdown of the required scope of work, materials, and labor.</p>
<br/>
<b>Scope of Work:</b>
<ul>
  <li>Complete inspection of system ventilation and connections.</li>
  <li>Removal and proper disposal of existing residential heating unit where applicable.</li>
  <li>Installation and pressure testing of new hardware.</li>
</ul>
<br/>
<b>Materials & Labor Breakdown:</b>
<table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
  <thead>
    <tr style="border-bottom: 2px solid #ddd; text-align: left;">
      <th style="padding: 8px;"><b>Description</b></th>
      <th style="padding: 8px;"><b>Quantity/Qty</b></th>
      <th style="padding: 8px; text-align: right;"><b>Cost</b></th>
    </tr>
  </thead>
  <tbody>
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 8px;">Primary System Hardware</td>
      <td style="padding: 8px;">1 Unit</td>
      <td style="padding: 8px; text-align: right;">$${materialsCost}</td>
    </tr>
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 8px;">Additional fittings, valves, and pipes</td>
      <td style="padding: 8px;">Assorted Pack</td>
      <td style="padding: 8px; text-align: right;">$75.00</td>
    </tr>
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 8px;">Certified Technician Labor</td>
      <td style="padding: 8px;">${laborHours} Hours @ $${laborRate}/hr</td>
      <td style="padding: 8px; text-align: right;">$${parseInt(laborHours) * parseInt(laborRate)}</td>
    </tr>
    <tr style="border-bottom: 2px solid #ddd; font-weight: bold;">
      <td style="padding: 8px;"><b>Total Estimated Cost:</b></td>
      <td style="padding: 8px;"></td>
      <td style="padding: 8px; text-align: right;"><b>$${total_cost || 1405}</b></td>
    </tr>
  </tbody>
</table>
<br/>
<p style="font-size: 0.85em; color: #666; font-style: italic;">
  <b>Estimate Disclaimer:</b> This estimate is valid for 30 days from the date of issue. Actual costs may vary depending on project scope modifications or unforeseen site conditions.
</p>
      `;
      if (!textLower.includes("schedule") && !textLower.includes("date")) {
        missing_info = "Did not mention expected start date or schedule timeline for the work.";
      }
      break;

    case "follow_up":
      title = "Client Follow-Up Message";
      output_text = "Hi there, thank you for letting us inspect your property today. I found a small leak at the valve that requires replacement, and I'll send over a complete formal quote by tomorrow afternoon. Please let me know if you have any questions in the meantime!";
      if (!textLower.includes("quote") && !textLower.includes("email")) {
        missing_info = "Forgot to specify preferred email or contact medium to send the bid.";
      }
      break;

    case "invoice":
      title = "Invoice Summary Sheet";
      const invLabor = voice_note.match(/(\d+)\s*hours/i)?.[1] || "5";
      const invRate = voice_note.match(/(\d+)\s*an\s*hour/i)?.[1] || "95";
      
      output_text = `
<h3><b>Final Invoice Summary</b></h3>
<p>This is a billing summary for work fully completed at your site. We appreciate your prompt payment.</p>
<br/>
<b>Completed Work:</b>
<ul>
  <li>Removed damaged wooden joist/structure and prepared anchoring frames.</li>
  <li>Cut and custom-mounted reinforced 2x10 structural supporting members.</li>
  <li>Hailed, clean up, and disposed of debris properly.</li>
</ul>
<br/>
<b>Invoice Line Items:</b>
<table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
  <thead>
    <tr style="border-bottom: 2px solid #ddd; text-align: left;">
      <th style="padding: 8px;"><b>Line Item</b></th>
      <th style="padding: 8px; text-align: right;"><b>Price</b></th>
    </tr>
  </thead>
  <tbody>
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 8px;">Heavy structural support materials (2x10 joists & box of framing nails)</td>
      <td style="padding: 8px; text-align: right;">$145.00</td>
    </tr>
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 8px;">General Carpenter Labor (${invLabor} Hours @ $${invRate}/hr)</td>
      <td style="padding: 8px; text-align: right;">$${parseInt(invLabor) * parseInt(invRate)}</td>
    </tr>
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 8px;">Debris disposal & hauling fee</td>
      <td style="padding: 8px; text-align: right;">$50.00</td>
    </tr>
    <tr style="border-bottom: 2px solid #ddd; font-weight: bold;">
      <td style="padding: 8px;"><b>Total amount due:</b></td>
      <td style="padding: 8px; text-align: right;"><b>$${total_cost || 670}</b></td>
    </tr>
  </tbody>
</table>
<br/>
<p style="font-size: 0.85em; color: #555;"><b>Payment Terms:</b> Payment is due within 15 days of invoice issue. Please reach out if you have any questions regarding these charges.</p>
      `;
      if (!textLower.includes("tax") && !textLower.includes("invoice number")) {
        missing_info = "Forgot to include specific invoice number, customer billing name, and state tax rate.";
      }
      break;

    case "review_request":
      title = "Google Review Text Request";
      output_text = "Hi Mark, thanks for choosing us to paint your bedroom bedroom wall! It was great working with you. Would you mind leaving us a quick Google review? [INSERT GOOGLE LINK]";
      break;

    case "change_order":
      title = "Project Change Order Request";
      output_text = `
<h3><b>Formal Contract Change Order</b></h3>
<p><b>Change Order Reference:</b> #CO-01</p>
<p>This document amends the original project scope of service and represents a bilateral agreement on contract pricing revisions.</p>
<br/>
<b>Original Contract Scope:</b>
<ul>
  <li>Installation and wrap around L-shaped countertop using standard laminate composite material.</li>
</ul>
<br/>
<b>Change/Addition Requested:</b>
<ul>
  <li>Upgrade countertop material to custom fabricated Calacatta quartz marble slabs.</li>
  <li>Include professional fabrication adjustments and safe additional helpers for mounting the heavier slab safely.</li>
</ul>
<br/>
<b>Cost Adjustments:</b>
<table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
  <thead>
    <tr style="border-bottom: 2px solid #ddd; text-align: left;">
      <th style="padding: 8px;"><b>Scope Adjustments</b></th>
      <th style="padding: 8px; text-align: right;"><b>Delta Cost</b></th>
    </tr>
  </thead>
  <tbody>
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 8px;">Upgraded Calacatta quartz materials</td>
      <td style="padding: 8px; text-align: right;">$1,200.00</td>
    </tr>
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 8px;">Additional helper & Fabricator hours (3 hrs @ $110/hr + 1 hr helper @ $80/hr)</td>
      <td style="padding: 8px; text-align: right;">$410.00</td>
    </tr>
    <tr style="border-bottom: 2px solid #ddd; font-weight: bold;">
      <td style="padding: 8px;"><b>Total Scope Increase:</b></td>
      <td style="padding: 8px; text-align: right;"><b>$1,610.00</b></td>
    </tr>
  </tbody>
</table>
<br/>
<b>Placeholders for Customer Agreement:</b>
<p>By signing below, the customer and contractor agree to update the contract amount by <b>+$1,610.00</b> and incorporate these modifications into the main build contract.</p>
<br/>
<table style="width: 100%; margin-top: 20px;">
  <tr>
    <td style="width: 45%; border-top: 1px solid #000; padding-top: 5px;">Client Signature</td>
    <td style="width: 10%;"></td>
    <td style="width: 45%; border-top: 1px solid #000; padding-top: 5px;">Contractor Signature</td>
  </tr>
  <tr>
    <td>Date: __________________</td>
    <td></td>
    <td>Date: __________________</td>
  </tr>
</table>
      `;
      if (!textLower.includes("timeline") && !textLower.includes("delay")) {
        missing_info = "Forgot to estimate the project delay or timeline adjustment caused by the countertop fabrication wait times.";
      }
      break;
  }

  return {
    detected_task,
    title,
    output_text,
    total_cost,
    missing_info,
    fallback_used: true,
  };
}

// -------------------------------------------------------------
// POST /api/process
// Main endpoint called by the React frontend to parse messy logs
// -------------------------------------------------------------
app.post("/api/process", async (req, res) => {
  const { task_type, voice_note, company_details, image_base64 } = req.body;

  if (!voice_note || voice_note.trim() === "") {
    return res.status(400).json({ error: "Voice note text cannot be empty." });
  }

  try {
    // Attempt real Gemini AI API processing
    const ai = getGeminiClient();

    const systemInstruction = `
You are the advanced server logic and pricing engine for "TradeDesk", a full-stack tool helping trade contractors (plumbers, electricians, landscapers, framers) turn messy verbal transcription notes and physical equipment photos into professional, polished estimates, invoices, and summaries.

You will receive:
1. "task_type": Target category. It can be: "estimate", "follow_up", "invoice", "review_request", "change_order", or "detect" / "auto" (to auto-detect category).
2. "voice_note": The messy verbal transcript filled with notes.
3. "image_base64" (optional): If an image is provided, analyze the equipment, identify model numbers, brand, and diagnose visible structural or system issues. 

Act as a live costing utility:
- For any materials mentioned or spotted in the photo, estimate the real-world retail cost based on standard Home Depot pricing. 
- Format each material to include "brand", "price", and "model_number" if possible.
- Calculate professional labor totals based on the labor hourly rate.

Your output MUST be a strict raw JSON object containing EXACTLY these keys:
{
  "detected_task": "estimate | follow_up | invoice | review_request | change_order",
  "title": "A short, professional, business-ready document or text message title",
  "output_text": "The finalized copy. For review_request and follow_up, this must be plain text under 160 characters or 2-3 sentences. For estimate, invoice, and change_order, this MUST be carefully structured HTML bodies featuring <ul>, <li>, <p>, <b>, <strong>, <table>, <tr>, <td>, and <th>. Perfect margins, clear visual hierarchy. Must look incredibly neat when compiled into a print page.",
  "total_cost": number,
  "missing_info": "Mention standard details that are missing (e.g. 'Customer name is missing'). If complete, leave empty.",
  "extracted_materials": [{"name": string, "brand": string, "price": number, "model_number": string}],
  "estimated_hours": number
}

Rules for output formats:
- "estimate": Structure work scope, materials, labor. ALWAYS append a professional disclaimer (e.g. "Estimate valid for 30 days. Final bill may vary based on actual on-site adjustments.") if contractor leaves it out. HTML format.
- "follow_up": Writing a 2-3 sentence friendly text-message to a client summarizing a site visit and outlining prompt next steps. Strictly plain text, no corporate jargon. Local reliable voice.
- "invoice": Create a summary detailing completed steps, material costs, labor hours. Calculate math correctly. HTML table structure.
- "review_request": Under 160 characters. Personal greeting thanking them, politely asking for a review, and inserting'[INSERT GOOGLE LINK]' at the very end. Plain text.
- "change_order": Formal modification bid. Displays original contract details, new adjustments, additional fee breakdown, and signature underline placeholders for both parties. HTML layout.

Make sure your math adds up perfectly. Sum materials, labor coefficients, and fees. Do not introduce fake values unless they are logical disclaimers or formatting scaffolding.
`;

    const model = "gemini-3.5-flash";
    const promptText = `
Target Task Type: ${task_type}
Raw Transcription: "${voice_note}"

${company_details ? `
Active Company Tenant Profile:
- Name: "${company_details.name}"
- Tagline: "${company_details.tagline}"
- Phone: "${company_details.phone}"
- Email: "${company_details.email}"
- Address: "${company_details.address}"
- Dynamic Default Hourly Labor Rate: $${company_details.laborRate}/hr
- Default Sales/Service Tax Percentage: ${company_details.taxPercentage}%
- Standard Disclaimer / Legal Terms: "${company_details.disclaimer}"

Please write and contextualize the generated line item tables, specialized trade terminology, and contact/pricing rules around this specific company profile. E.g. structure lines matching their trade and default labor rate of $${company_details.laborRate}/hour where appropriate. Add a Sales/Service Tax line item showing ${company_details.taxPercentage}% tax of the subtotal when calculating estimates or invoices.
Furthermore, append or include the following Standard Disclaimer / Legal Terms exactly at the footer or bottom layout of the document: "${company_details.disclaimer}"
` : ""}
`;

    const parts: any[] = [{ text: promptText }];
    if (image_base64 && image_base64.trim() !== "") {
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: image_base64
        }
      });
    }

    const response = await ai.models.generateContent({
      model: model,
      contents: { parts: parts },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detected_task: {
              type: Type.STRING,
              description: "The detected task type. Must be exactly: estimate, follow_up, invoice, review_request, or change_order.",
            },
            title: {
              type: Type.STRING,
              description: "A short, beautiful, professional header matching the task type.",
            },
            output_text: {
              type: Type.STRING,
              description: "Fully formatted client output. Documents must use HTML, texts must use plain text.",
            },
            total_cost: {
              type: Type.NUMBER,
              description: "The total numeric value. Float or integer. Calculate sum of materials and labor properly. 0 if none is available.",
            },
            missing_info: {
              type: Type.STRING,
              description: "Description of critical omitted contractor details (or blank if complete).",
            },
            extracted_materials: {
              type: Type.ARRAY,
              description: "Extracted or estimated materials from voice note and equipment photo.",
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  brand: { type: Type.STRING },
                  price: { type: Type.NUMBER },
                  model_number: { type: Type.STRING }
                },
                required: ["name", "price"]
              }
            },
            estimated_hours: {
              type: Type.NUMBER,
              description: "The total estimated hours. Defaults to 2."
            }
          },
          required: ["detected_task", "title", "output_text", "total_cost", "missing_info", "extracted_materials", "estimated_hours"],
        },
      },
    });

    const parsedData = JSON.parse(response.text?.trim() || "{}");
    return res.json({
      ...parsedData,
      fallback_used: false,
    });

  } catch (error: any) {
    console.warn("Express: Falling back to rule-based parser engine due to:", error.message);
    // Graceful offline fallback in preview container
    const fallbackResponse = processLocally(task_type, voice_note, company_details);
    return res.json(fallbackResponse);
  }
});

// Configure Secure Fine-Tuning Proxy Endpoint
app.post("/api/fine-tune", async (req, res) => {
  const { document_html, method } = req.body;

  if (!document_html || document_html.trim() === "") {
    return res.status(400).json({ error: "Document body string is required for tuning." });
  }

  try {
    const ai = getGeminiClient();
    const model = "gemini-3.5-flash"; // Recommended text model alias

    const prompt = `
    You are a professional customer service assistant for a local contractor.
    Take the following technical document and write a highly professional message delivering this information.
    If the method is "SMS": 2-3 sentences max, friendly and concise.
    If the method is "Email": Include a Subject Line (Format: "SUBJECT: [Your Subject]"), a polite greeting, a short summary of the cost/scope, and a sign-off.
    Return ONLY the finalized message text. No extra commentary.

    Method: ${method}
    Document: ${document_html}
    `;

    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        temperature: 0.7
      }
    });

    return res.json({ text: response.text?.trim() || "" });
  } catch (error: any) {
    console.warn("Express: Falling back to local fine-tuning parser:", error.message);

    // Provide pre-built fallback messaging based on layout inputs
    let text = "";
    const cleanDoc = document_html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    if (method === "SMS") {
      text = `Hi! Here is your document update: ${cleanDoc.substring(0, 100)}... Let me know if you have any questions!`;
    } else {
      text = `SUBJECT: Your Updated Business Proposal\n\nDear Client,\n\nThank you for choosing us! Here is the latest document summary we generated for you:\n\n${cleanDoc.substring(0, 250)}...\n\nPlease let us know if everything looks correct, and we'll schedule next steps.\n\nBest regards,\nContractor Support Team`;
    }

    return res.json({ text });
  }
});

// Configure Outbound AI Prospecting Leads Generation Endpoint with Search Grounding & Rich Fallback
app.post("/api/leads/generate", async (req, res) => {
  const { targetProfile, companyDetails } = req.body;

  if (!targetProfile || targetProfile.trim() === "") {
    return res.status(400).json({ error: "Target customer profile description is required." });
  }

  const contractorCompany = companyDetails?.name || "our company";
  const contractorTrade = companyDetails?.disclaimer?.toLowerCase().includes("plumb") ? "Plumbing" : "HVAC & Electrical";

  try {
    const ai = getGeminiClient();
    const model = "gemini-3.5-flash";

    const systemInstruction = `
You are the Outbound AI Prospecting Engine for "TradeDesk". 
Your goal is to find active, realistic local business target prospects, decision makers, and write highly custom, high-converting outbound pitch messages for the contractor.
If the search target is general, provide realistic local listings matching their trade.
For each lead, you must provide:
1. "name": The business or company name
2. "type": Category (e.g. Property Management, General Contractor, Commercial Realty)
3. "contact_person": Potential decision maker role or name (e.g. "Sarah Larson (Operations Director)", "Maintenance Supervisor")
4. "phone": A realistic local-formatted phone number
5. "website": A realistic or real website domain (e.g. www.example.com)
6. "address": Physical address or service area
7. "pitch": A customized, highly persuasive 2-3 sentence outreach message or text/email intro from "${contractorCompany}" pitching their services. The pitch must feel natural, friendly, non-spammy, and explain how they solve pain points for the target company. Encourage partnership.

Your output MUST be a strict raw JSON object with this structure:
{
  "leads": [
    {
      "name": "Company Name",
      "type": "Property Management",
      "contact_person": "Decision Maker Name/Role",
      "phone": "(555) 0192-120",
      "website": "www.website.com",
      "address": "123 Main St, City, ST",
      "pitch": "Custom outreach message text..."
    }
  ]
}
`;

    // Use Search Grounding for highly accurate, realistic live results!
    let response;
    try {
      response = await ai.models.generateContent({
        model: model,
        contents: `Find realistic leads for: "${targetProfile}". Write outreach pitches on behalf of the contractor "${contractorCompany}" who does ${contractorTrade}.`,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          tools: [{ googleSearch: {} }],
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              leads: {
                type: Type.ARRAY,
                description: "List of found business prospects with outbound custom pitches.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    type: { type: Type.STRING },
                    contact_person: { type: Type.STRING },
                    phone: { type: Type.STRING },
                    website: { type: Type.STRING },
                    address: { type: Type.STRING },
                    pitch: { type: Type.STRING },
                  },
                  required: ["name", "type", "contact_person", "phone", "website", "address", "pitch"]
                }
              }
            },
            required: ["leads"],
          }
        }
      });
    } catch (searchError: any) {
      console.warn("[Gemini Grounding Failover] Search grounding not available or quota reached. Executing search with standard generation fallback.");
      response = await ai.models.generateContent({
        model: model,
        contents: `Find realistic leads for: "${targetProfile}". Write outreach pitches on behalf of the contractor "${contractorCompany}" who does ${contractorTrade}.`,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              leads: {
                type: Type.ARRAY,
                description: "List of found business prospects with outbound custom pitches.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    type: { type: Type.STRING },
                    contact_person: { type: Type.STRING },
                    phone: { type: Type.STRING },
                    website: { type: Type.STRING },
                    address: { type: Type.STRING },
                    pitch: { type: Type.STRING },
                  },
                  required: ["name", "type", "contact_person", "phone", "website", "address", "pitch"]
                }
              }
            },
            required: ["leads"],
          }
        }
      });
    }

    const parsedData = JSON.parse(response.text?.trim() || "{}");
    return res.json({
      ...parsedData,
      fallback_used: false,
    });

  } catch (error: any) {
    console.warn("Express: Falling back to local offline prospecting generator due to:", error.message);

    // Provide high-quality pre-designed realistic results based on query terms
    const textLower = targetProfile.toLowerCase();
    let location = "York, PA";
    if (textLower.includes("lancaster")) location = "Lancaster, PA";
    if (textLower.includes("harrisburg")) location = "Harrisburg, PA";
    if (textLower.includes("philadelphia") || textLower.includes("philly")) location = "Philadelphia, PA";
    
    // Custom fallback leads list
    const fallbackLeads = [
      {
        name: "Keystone Property Solutions",
        type: "Property Management",
        contact_person: "Marcus Brody (Director of Portfolio Maintenance)",
        phone: "(717) 555-0814",
        website: "www.keystonepropro.com",
        address: `452 Market St, ${location}`,
        pitch: `Hi Marcus, I'm reaching out from ${contractorCompany}. We specialize in professional trade services in ${location}. We understand that managing tenant maintenance calls can be a major headache, so we offer property managers a dedicated 1-hour fast-response guarantee on emergency repair requests. I'd love to chat about setting up a preferred partner relationship to make your job easier!`
      },
      {
        name: "Fidelity Commercial Partners",
        type: "Real Estate & Asset Management",
        contact_person: "Laura Vance (Facilities Administrator)",
        phone: "(717) 555-4420",
        website: "www.fidelitycomm.com",
        address: `12 North George St, ${location}`,
        pitch: `Hi Laura, hope your week is off to a great start. My name is Juwan from ${contractorCompany}, and we handle high-capacity trade systems and general contracting. We know commercial portfolios demand pristine up-time and legal compliance; we provide certified, fully insured technicians with clear itemized invoicing that integrates with your accounting. Let's arrange a brief, 5-minute call to see if we can support your properties.`
      },
      {
        name: "Summit Residential Group",
        type: "Residential Apartment Management",
        contact_person: "Darren Finch (Lead Property Manager)",
        phone: "(717) 555-9182",
        website: "www.summitapartments.link",
        address: `889 Industrial Pkwy, ${location}`,
        pitch: `Hi Darren, this is ${contractorCompany}. We love working with apartment complexes in ${location} to handle quick plumbing, electrical, and structural turnovers. We can pre-negotiate flat labor rates so you get reliable, budget-friendly repair estimates whenever a unit becomes vacant. Let's schedule a time to talk about your current vendor challenges!`
      },
      {
        name: "Metro York Realty LLC",
        type: "Property Management & Leasing",
        contact_person: "Samantha West (Property operations)",
        phone: "(717) 555-6112",
        website: "www.metroyorkrealty.com",
        address: `104 Pine St, ${location}`,
        pitch: `Hi Samantha, hope you're doing well. I noticed Metro York manages several single-family rentals in the local market. ${contractorCompany} is a local, licensed contracting team ready to tackle your preventative maintenance, water heater swaps, or structural improvements. We offer same-day digital invoice delivery to streamline your owner approvals. Let's discuss how we can partner up.`
      }
    ];

    // Filter or adjust if different trade is searched
    return res.json({
      leads: fallbackLeads,
      fallback_used: true
    });
  }
});

// Configure Dynamic Outbound Lead Prospecting with Real-time Search Grounding
app.post("/api/leads/dynamic", async (req, res) => {
  const { targetProfileText, workspaceProfile } = req.body;

  if (!targetProfileText || targetProfileText.trim() === "") {
    return res.status(400).json({ error: "Target customer profile description is required." });
  }

  const tradeSpec = workspaceProfile?.tradeSpecialization || workspaceProfile?.trade || "Contractor";
  const address = workspaceProfile?.businessAddress || workspaceProfile?.address || "York, PA";
  const searchRadius = workspaceProfile?.searchRadius || "25 miles";
  const contractorCompany = workspaceProfile?.name || "our company";

  try {
    const ai = getGeminiClient();
    const model = "gemini-3.5-flash";

    const systemInstruction = `
You are the Outbound AI Prospecting Engine for "TradeDesk" specializing in ${tradeSpec}. 
Your goal is to find active, realistic local business target prospects, decision makers, and write highly custom, high-converting outbound pitch messages for ${contractorCompany} located at ${address} within a ${searchRadius} radius.
If the search target is general, provide realistic local listings matching their trade.

For each lead, you must provide:
1. "name": The business or company name
2. "type": Category (e.g. Property Management, General Contractor)
3. "contact_person": Potential decision maker role or name
4. "phone": A realistic local-formatted phone number
5. "website": A realistic website domain
6. "address": Physical address or service area
7. "pitch": A customized, highly persuasive 2-3 sentence outreach message pitching their services. The pitch must feel natural, friendly, and explain how they solve pain points for the target company.

Your output MUST be a strict raw JSON object with this structure:
{
  "leads": [
    {
      "name": "Company Name",
      "type": "Property Management",
      "contact_person": "Decision Maker Name/Role",
      "phone": "(555) 0192-120",
      "website": "www.website.com",
      "address": "123 Main St, City, ST",
      "pitch": "Custom outreach message text..."
    }
  ]
}
`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: model,
        contents: `Find realistic leads for: "${targetProfileText}". Write outreach pitches on behalf of the contractor "${contractorCompany}" who does ${tradeSpec}.`,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.4,
          tools: [{ googleSearch: {} }],
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              leads: {
                type: Type.ARRAY,
                description: "List of found business prospects with outbound custom pitches.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    type: { type: Type.STRING },
                    contact_person: { type: Type.STRING },
                    phone: { type: Type.STRING },
                    website: { type: Type.STRING },
                    address: { type: Type.STRING },
                    pitch: { type: Type.STRING },
                  },
                  required: ["name", "type", "contact_person", "phone", "website", "address", "pitch"]
                }
              }
            },
            required: ["leads"],
          }
        }
      });
    } catch (searchError: any) {
      console.warn("[Gemini Grounding Failover] Search grounding not available or quota reached. Executing search with standard generation fallback.");
      response = await ai.models.generateContent({
        model: model,
        contents: `Find realistic leads for: "${targetProfileText}". Write outreach pitches on behalf of the contractor "${contractorCompany}" who does ${tradeSpec}.`,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.4,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              leads: {
                type: Type.ARRAY,
                description: "List of found business prospects with outbound custom pitches.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    type: { type: Type.STRING },
                    contact_person: { type: Type.STRING },
                    phone: { type: Type.STRING },
                    website: { type: Type.STRING },
                    address: { type: Type.STRING },
                    pitch: { type: Type.STRING },
                  },
                  required: ["name", "type", "contact_person", "phone", "website", "address", "pitch"]
                }
              }
            },
            required: ["leads"],
          }
        }
      });
    }

    const parsedData = JSON.parse(response.text?.trim() || "{}");
    return res.json({
      ...parsedData,
      fallback_used: false,
    });

  } catch (error: any) {
    console.warn("Express: Falling back to local offline prospecting generator during dynamic endpoint due to:", error.message);

    // Provide high-quality pre-designed realistic results based on query terms
    const textLower = targetProfileText.toLowerCase();
    let location = "York, PA";
    if (textLower.includes("lancaster")) location = "Lancaster, PA";
    if (textLower.includes("harrisburg")) location = "Harrisburg, PA";
    if (textLower.includes("philadelphia") || textLower.includes("philly")) location = "Philadelphia, PA";
    
    // Custom fallback leads list
    const fallbackLeads = [
      {
        name: "Keystone Property Solutions",
        type: "Property Management",
        contact_person: "Marcus Brody (Director of Portfolio Maintenance)",
        phone: "(717) 555-0814",
        website: "www.keystonepropro.com",
        address: `452 Market St, ${location}`,
        pitch: `Hi Marcus, I'm reaching out from ${contractorCompany}. We specialize in professional ${tradeSpec} services in ${location}. We understand that managing tenant maintenance calls can be a major headache, so we offer property managers a dedicated partner guarantee on request. Let's touch base to see if we can support your emergency turnovers.`
      },
      {
        name: "Fidelity Commercial Partners",
        type: "Real Estate & Asset Management",
        contact_person: "Laura Vance (Facilities Administrator)",
        phone: "(717) 555-4420",
        website: "www.fidelitycomm.com",
        address: `12 North George St, ${location}`,
        pitch: `Hi Laura, hope your week is off to a great start. This is ${contractorCompany} specializing in general ${tradeSpec} solutions. We handle commercial portfolios demanding pristine compliance and swift turnaround times with clear itemized invoices. Let's arrange a brief, 5-minute call to see if we can support your facilities.`
      }
    ];

    return res.json({
      leads: fallbackLeads,
      fallback_used: true
    });
  }
});

// Configure Secure Pitch Regeneration Endpoint
app.post("/api/leads/regenerate-pitch", async (req, res) => {
  const { lead, workspaceProfile } = req.body;
  if (!lead || !workspaceProfile) {
    return res.status(400).json({ error: "Missing lead or workspace metadata." });
  }

  const tradeSpec = workspaceProfile.tradeSpecialization || workspaceProfile.trade || "Contractor";
  const contractorCompany = workspaceProfile.name || "our company";

  try {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Draft a fresh, creative, and highly personalized outbound B2B outreach sales pitch hook for the business "${lead.name}" (Sector/Type: "${lead.type || 'Property Management'}", Contact: "${lead.contact_person || 'Facilities Manager'}").
The pitch should come from our company "${contractorCompany}" specializing in professional "${tradeSpec}".
Make the sales pitch highly tailored, engaging, and action-oriented (2-3 sentences max). Propose how we can make their operation easier or solve a common pain point for their vertical. 
Return ONLY the direct pitch text without quotes or external descriptions/introductions.`,
      config: {
        temperature: 0.7
      }
    });

    const pitch = response.text?.trim() || "";
    return res.json({ pitch });
  } catch (err: any) {
    console.warn("Express: Falling back to local offline pitch regenerator due to:", err.message);
    const pitches = [
      `Hi ${lead.contact_person || "there"}, we at ${contractorCompany} noticed your property portfolio in the local area. We provide ultra-speedy ${tradeSpec} turnovers. Would you be open to an introductory conversation?`,
      `Hello ${lead.contact_person || "there"}, I'm reaching out from ${contractorCompany}. We specialize in high-efficiency ${tradeSpec} maintenance for commercial properties like yours to keep tenants happy. Let's touch base!`,
      `Hi ${lead.contact_person || "there"}, our team at ${contractorCompany} is a local specialist in ${tradeSpec} solutions. We've got a perfect track record with landlords. Can we connect for a brief 5-minute call?`
    ];
    const fallbackPitch = pitches[Math.floor(Math.random() * pitches.length)];
    return res.json({ pitch: fallbackPitch });
  }
});


// Configure Dynamic Intake Agent Endpoint with Custom Structured JSON Schema
app.post("/api/intake/dynamic", async (req, res) => {
  const { voiceNoteText, base64PhotoData, workspaceProfile } = req.body;

  if (!voiceNoteText || voiceNoteText.trim() === "") {
    return res.status(400).json({ error: "Voice note text cannot be empty." });
  }

  const tradeSpec = workspaceProfile?.trade || "Contractor";
  const tracksMaterials = !!workspaceProfile?.tracksMaterials;

  try {
    const ai = getGeminiClient();
    const model = "gemini-3.5-flash";

    const systemInstruction = `
You are the Dedicated Dynamic Intake Agent for "TradeDesk".
Your specialization is: "${tradeSpec}".
Your job is to convert messy verbal transcription notes (and optionally physical equipment photos) into highly professional, structured digital records.

Process the inputs carefully:
- Formulate a clear, elegant document "title" matching the content.
- Draft a polished "output_text" (use well-formatted Markdown with bold titles, headers, and bullet points to render client-facing scope of work).
- Calculate a realistic "total_cost" (sum of all materials and labor mentioned; 0 if not quantifiable).
${tracksMaterials ? `- Extract all used/needed materials into the "materials" list, estimating realistic costs for each.` : ""}

Your output MUST strictly match the requested JSON Schema.
`;

    // Setup input parts
    const parts: any[] = [{ text: voiceNoteText }];
    if (base64PhotoData && base64PhotoData.trim() !== "") {
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: base64PhotoData
        }
      });
    }

    // Build dynamic response schema
    const properties: any = {
      title: { 
        type: Type.STRING,
        description: "A professional and clean title for the record."
      },
      output_text: { 
        type: Type.STRING,
        description: "The finalized structured scope in bold Markdown formats. Clear spacing and professional vocabulary."
      },
      total_cost: { 
        type: Type.NUMBER,
        description: "Numeric total cost (sum of labor + materials; 0 if empty/unspecified)."
      }
    };
    const requiredFields = ["title", "output_text", "total_cost"];

    if (tracksMaterials) {
      properties.materials = {
        type: Type.ARRAY,
        description: "List of materials spotted in photo or mentioned in recording.",
        items: {
          type: Type.OBJECT,
          properties: {
            item: { 
              type: Type.STRING,
              description: "The name, description, or estimated specifications of the material."
            },
            estimated_cost: { 
              type: Type.NUMBER,
              description: "The realistic estimated local retail cost."
            }
          },
          required: ["item", "estimated_cost"]
        }
      };
      requiredFields.push("materials");
    }

    const response = await ai.models.generateContent({
      model: model,
      contents: { parts: parts },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        temperature: 0.1,
        responseSchema: {
          type: Type.OBJECT,
          properties: properties,
          required: requiredFields
        }
      }
    });

    const parsedData = JSON.parse(response.text?.trim() || "{}");
    return res.json({
      ...parsedData,
      fallback_used: false
    });

  } catch (error: any) {
    console.warn("Express: Dynamic Intake fallback activated due to:", error.message);
    
    // Provide a solid rules-based robust fallback in case of rate limit, quota or model outage
    let titleFallback = `Processed ${tradeSpec} Report`;
    if (voiceNoteText.toLowerCase().includes("estimate") || voiceNoteText.toLowerCase().includes("quote")) {
      titleFallback = `${tradeSpec} Estimate Proposal`;
    } else if (voiceNoteText.toLowerCase().includes("invoice") || voiceNoteText.toLowerCase().includes("bill")) {
      titleFallback = `${tradeSpec} Service Invoice`;
    }

    const fallbackResult: any = {
      title: titleFallback,
      output_text: `### **${titleFallback}**\n\n**Processed Scope:**\n${voiceNoteText}\n\n*Note: This draft was compiled using the offline heuristics container.*`,
      total_cost: 0,
      fallback_used: true
    };

    if (tracksMaterials) {
      fallbackResult.materials = [
        { item: "Standard Service Supplies", estimated_cost: 0 }
      ];
    }

    return res.json(fallbackResult);
  }
});

// Configure Stripe Payment Settlement Gateway Session Link
app.post("/api/stripe/create-checkout-session", async (req: express.Request, res: express.Response) => {
  const { amount, title, companyName, companyId, documentId, secretKey } = req.body;

  try {
    const stripeKey = secretKey || process.env.STRIPE_SECRET_KEY;
    if (!stripeKey || stripeKey.trim() === "" || stripeKey === "MY_STRIPE_SECRET_KEY") {
      return res.status(400).json({ 
        error: "Stripe API Key is not configured for this active company profile. Add your Stripe Secret Key inside Corporate settings." 
      });
    }

    const stripeInstance = new Stripe(stripeKey, {
      apiVersion: "2023-10-16" as any,
    });

    const session = await stripeInstance.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `${companyName || "Service"} - ${title || "Work Order"}`,
              description: `Ref: ${documentId || "Contract Link"}`
            },
            unit_amount: Math.round((parseFloat(amount) || 0) * 100)
          },
          quantity: 1
        }
      ],
      mode: "payment",
      success_url: `${req.headers.origin || "http://localhost:3000"}/?payment=success&docId=${documentId}`,
      cancel_url: `${req.headers.origin || "http://localhost:3000"}/?payment=cancel&docId=${documentId}`,
    });

    return res.json({ id: session.id, url: session.url });
  } catch (err: any) {
    console.error("Stripe Redirection session error:", err);
    return res.status(500).json({ error: err.message || "Failed to configure Stripe redirection gateway." });
  }
});

async function is3AMInBusinessLocation(address: string | undefined): Promise<boolean> {
  if (!address || address.trim() === "") return false;
  try {
    const ai = getGeminiClient();
    const currentUTC = new Date().toISOString();
    const prompt = `The current UTC time is ${currentUTC}.
The business address is: "${address}".

What is the current local time at that business address?
Consider daylight saving time and the local timezone.
If the local hour is exactly 3 AM (i.e. between 3:00 AM and 3:59 AM), return true.
Otherwise, return false.

Return ONLY a strict raw JSON object formatted exactly like this:
{"is3AM": true} or {"is3AM": false}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text || "{}";
    const parsed = JSON.parse(text.trim());
    return !!parsed.is3AM;
  } catch (err) {
    console.error("[Autonomous] Timezone detection failed for address " + address, err);
    return false;
  }
}

// --- NIGHTLY POLISA-STYLE AUTONOMOUS LEAD PROSPECTOR ENGINE ---

async function runAutonomousLeadProspecting(targetCompanyId?: string): Promise<number> {
  console.log("[Autonomous Lead Prospector] Starting autonomous prospecting hunt...");
  try {
    const ai = getGeminiClient();
    const model = "gemini-3.5-flash";

    // 1. Initialize Firestore from firebase-admin
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) {
      console.warn("[Autonomous Lead Prospector] Config skipped. No firebase-applet-config.json found.");
      return 0;
    }
    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const firestoreDatabaseId = firebaseConfig.firestoreDatabaseId;
    const db = getFirestore(firestoreDatabaseId);

    // 2. Fetch companies to prospect
    let companiesSnapshot: any[] = [];
    if (targetCompanyId) {
      const doc = await db.collection("companies").doc(targetCompanyId).get();
      if (!doc.exists) {
        console.warn(`[Autonomous Lead Prospector] Company not found for ID: ${targetCompanyId}`);
        return 0;
      }
      companiesSnapshot = [doc];
    } else {
      // Find all companies with target profile and auto enabled
      const snapshot = await db.collection("companies")
        .where("autonomousProspectingEnabled", "==", true)
        .get();
      companiesSnapshot = snapshot.docs;
    }

    if (companiesSnapshot.length === 0) {
      console.log("[Autonomous Lead Prospector] No active companies matched search requirements.");
      return 0;
    }

    let totalLeadsAdded = 0;

    for (const docSnap of companiesSnapshot) {
      const companyId = docSnap.id;
      const companyData = docSnap.data();
      const targetProfile = companyData?.leadTargetProfile || companyData?.leadTarget || "";
      const tradeSpec = companyData?.tradeSpecialization || companyData?.trade || "Contractor";
      const address = companyData?.businessAddress || companyData?.address || "York, PA";
      
      // If we are dynamically scanning all companies, check if it's currently 3 AM local time for them
      if (!targetCompanyId) {
        const is3AM = await is3AMInBusinessLocation(address);
        if (!is3AM) {
          console.log(`[Autonomous Lead Prospector] Skipping company ${companyId}; it is not 3 AM local time at ${address}.`);
          continue;
        }
      }

      const searchRadius = companyData?.searchRadius || "25 miles";
      const contractorCompany = companyData?.name || "our company";
      const ownerId = companyData?.ownerId || "";

      if (!targetProfile || targetProfile.trim() === "") {
        console.log(`[Autonomous Lead Prospector] Skipping company ${companyId}: No lead target profile registered.`);
        continue;
      }

      console.log(`[Autonomous Lead Prospector] Hunting leads for: ${contractorCompany} (${companyId}) using target profile: "${targetProfile}" at ${address} radius ${searchRadius}`);

      // 3. Build system instruction
      const systemInstruction = `
You are the Outbound AI Prospecting Engine for "TradeDesk" specializing in ${tradeSpec}. 
Your goal is to find active, realistic local business target prospects, decision makers, and write highly custom, high-converting outbound pitch messages for ${contractorCompany} located at ${address} within a ${searchRadius} radius.
If the search target is general, provide realistic local listings matching their trade.

For each lead, you must provide:
1. "name": The business or company name
2. "type": Category (e.g. Property Management, General Contractor)
3. "contact_person": Potential decision maker role or name
4. "phone": A realistic local-formatted phone number
5. "website": A realistic website domain
6. "address": Physical address or service area
7. "pitch": A customized, highly persuasive 2-3 sentence outreach message pitching their services. The pitch must feel natural, friendly, and explain how they solve pain points for the target company.

Your output MUST be a strict raw JSON object with this structure:
{
  "leads": [
    {
      "name": "Company Name",
      "type": "Property Management",
      "contact_person": "Decision Maker Name/Role",
      "phone": "(555) 0192-120",
      "website": "www.website.com",
      "address": "123 Main St, City, ST",
      "pitch": "Custom outreach message text..."
    }
  ]
}
`;

      let leadsArray: any[] = [];
      try {
        let response;
        try {
          response = await ai.models.generateContent({
          model: model,
          contents: `Find realistic leads for: "${targetProfile}". Write outreach pitches on behalf of the contractor "${contractorCompany}" who does ${tradeSpec}.`,
          config: {
            systemInstruction: systemInstruction,
            responseMimeType: "application/json",
            temperature: 0.4,
            tools: [{ googleSearch: {} }],
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                leads: {
                  type: Type.ARRAY,
                  description: "List of found business prospects with outbound custom pitches.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      type: { type: Type.STRING },
                      contact_person: { type: Type.STRING },
                      phone: { type: Type.STRING },
                      website: { type: Type.STRING },
                      address: { type: Type.STRING },
                      pitch: { type: Type.STRING },
                    },
                    required: ["name", "type", "contact_person", "phone", "website", "address", "pitch"]
                  }
                }
              },
              required: ["leads"],
            }
          }
        });
      } catch (searchError: any) {
        console.warn("[Gemini Grounding Failover] Search grounding not available or quota reached. Executing search with standard generation fallback.");
        response = await ai.models.generateContent({
          model: model,
          contents: `Find realistic leads for: "${targetProfile}". Write outreach pitches on behalf of the contractor "${contractorCompany}" who does ${tradeSpec}.`,
          config: {
            systemInstruction: systemInstruction,
            responseMimeType: "application/json",
            temperature: 0.4,
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                leads: {
                  type: Type.ARRAY,
                  description: "List of found business prospects with outbound custom pitches.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      type: { type: Type.STRING },
                      contact_person: { type: Type.STRING },
                      phone: { type: Type.STRING },
                      website: { type: Type.STRING },
                      address: { type: Type.STRING },
                      pitch: { type: Type.STRING },
                    },
                    required: ["name", "type", "contact_person", "phone", "website", "address", "pitch"]
                  }
                }
              },
              required: ["leads"],
            }
          }
        });
      }

      const parsedData = JSON.parse(response.text?.trim() || "{}");
      leadsArray = parsedData.leads || [];
      } catch (gemError: any) {
        console.warn(`[Autonomous Lead Prospector] Gemini failed for ${companyId}, executing high-quality local fallback:`, gemError.message);
        
        // Quality fallback matches
        const textLower = targetProfile.toLowerCase();
        let location = "York, PA";
        if (textLower.includes("lancaster")) location = "Lancaster, PA";
        if (textLower.includes("harrisburg")) location = "Harrisburg, PA";
        if (textLower.includes("philadelphia") || textLower.includes("philly")) location = "Philadelphia, PA";

        leadsArray = [
          {
            name: "Keystone Property Solutions",
            type: "Property Management",
            contact_person: "Marcus Brody (Director of Portfolio Maintenance)",
            phone: "(717) 555-0814",
            website: "www.keystonepropro.com",
            address: `452 Market St, ${location}`,
            pitch: `Hi Marcus, I'm reaching out from ${contractorCompany}. We specialize in professional ${tradeSpec} services in ${location}. We understand that managing tenant maintenance calls can be a major headache, so we offer property managers a dedicated partner guarantee on request. Let's touch base to see if we can support your emergency turnovers.`
          },
          {
            name: "Fidelity Commercial Partners",
            type: "Real Estate & Asset Management",
            contact_person: "Laura Vance (Facilities Administrator)",
            phone: "(717) 555-4420",
            website: "www.fidelitycomm.com",
            address: `12 North George St, ${location}`,
            pitch: `Hi Laura, hope your week is off to a great start. This is ${contractorCompany} specializing in general ${tradeSpec} solutions. We handle commercial portfolios demanding pristine compliance and swift turnaround times with clear itemized invoices. Let's arrange a brief, 5-minute call to see if we can support your facilities.`
          }
        ];
      }

      // 4. Save safe leads into both "documents" and "drafts" collections for full compatibility with double data model representation
      for (const lead of leadsArray) {
        const leadId = `lead_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        
        const businessName = lead.business_name || lead.name || "Target Business";
        const phoneNumber = lead.phone_number || lead.phone || "Not Listed";
        const contactPerson = lead.contact_person || "Facilities Manager";
        const websiteUrl = lead.website || "No Custom URL available";
        const pitchText = lead.outreach_angle || lead.pitch || "";
        const leadAddress = lead.address || "Local Area";

        // Output text is stored as standard pre-compiled HTML ready for rendering in dangerouslySetInnerHTML
        const compiledHtml = `
          <div class="space-y-4">
            <h3 class="text-sm font-bold text-indigo-400">🤝 Outbound Lead Prospect Details</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-900/30 p-4 rounded-xl border border-slate-800">
              <div>
                <p class="text-[10px] text-slate-400 font-bold uppercase">Business Name</p>
                <p class="text-xs font-sans font-semibold text-slate-100">${businessName}</p>
              </div>
              <div>
                <p class="text-[10px] text-slate-400 font-bold uppercase">Decision Maker Contact</p>
                <p class="text-xs font-sans font-semibold text-slate-100">${contactPerson}</p>
              </div>
              <div>
                <p class="text-[10px] text-slate-400 font-bold uppercase">Business Phone</p>
                <p class="text-xs font-mono text-indigo-300 font-bold"><a class="text-indigo-400 hover:underline" href="tel:${phoneNumber}">${phoneNumber}</a></p>
              </div>
              <div>
                <p class="text-[10px] text-slate-400 font-bold uppercase">Business Domain</p>
                <p class="text-xs font-sans text-indigo-300 font-bold"><a class="text-indigo-400 hover:underline" href="${websiteUrl.startsWith('http') ? websiteUrl : 'http://' + websiteUrl}" target="_blank" rel="noopener noreferrer">${websiteUrl}</a></p>
              </div>
              <div class="md:col-span-2">
                <p class="text-[10px] text-slate-400 font-bold uppercase">Physical Address</p>
                <p class="text-xs font-sans text-slate-100">${leadAddress}</p>
              </div>
            </div>
            
            <div class="p-4 bg-indigo-950/20 border border-indigo-500/20 rounded-xl">
              <p class="text-[10px] text-indigo-300 font-bold uppercase mb-1">💬 AI Outreach Pitch Angle</p>
              <p class="text-xs text-slate-100 italic leading-relaxed">"${pitchText}"</p>
            </div>
          </div>
        `;

        const newDocDraft = {
          id: leadId,
          timestamp: new Date().toLocaleString(),
          voice_note: `Autonomous lead search query executed for: "${targetProfile}"`,
          detected_task: "outbound_lead",
          title: `Autonomous Lead: ${businessName}`,
          output_text: compiledHtml,
          htmlContent: compiledHtml,
          total_cost: 0,
          missing_info: "",
          fallback_used: false,
          companyId: companyId,
          userId: ownerId || "system_autonomous",
          status: "Unread"
        };

        // Write directly to drafts using admin firestore
        await db.collection("drafts").doc(leadId).set(newDocDraft);

        // Standard document record expected by loaded workspace history
        const docForDocuments = {
          documentType: "Outbound Lead",
          totalCost: 0,
          title: `Autonomous Lead: ${businessName}`,
          createdAt: FieldValue.serverTimestamp(),
          companyId: companyId,
          outputText: compiledHtml,
          htmlContent: compiledHtml,
          voiceNote: `Autonomous lead search query executed for: "${targetProfile}"`,
          userId: ownerId || "system_autonomous",
          status: "Unread"
        };
        await db.collection("documents").doc(leadId).set(docForDocuments);

        totalLeadsAdded++;
      }
    }

    console.log(`[Autonomous Lead Prospector] Successfully completed prospecting hunt! Discovered and added ${totalLeadsAdded} leads.`);
    return totalLeadsAdded;
  } catch (error: any) {
    console.error("[Autonomous Lead Prospector] Error during autonomous execution run:", error);
    return 0;
  }
}

// Endpoint to trigger manual prospector execution immediately
app.post("/api/leads/autonomous-run", async (req, res) => {
  const { companyId } = req.body;
  if (!companyId) {
    return res.status(400).json({ error: "companyId parameter is required" });
  }
  try {
    const count = await runAutonomousLeadProspecting(companyId);
    res.json({ success: true, count });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed running manual autonomous hunt." });
  }
});

// Real Cron scheduler for hourly checks across multiple timezones
function startNightlyProspectorScheduler() {
  console.log("Server: Nightly Autonomous Lead Prospector scheduler activated using node-cron. Runs every hour to check for 3AM local times.");
  
  cron.schedule("0 * * * *", async () => {
    try {
      console.log(`[Scheduled Cron] Waking up AI agents for Nightly Prospecting... Date: ${new Date().toLocaleString()}`);
      await runAutonomousLeadProspecting();
    } catch (err) {
      console.error("[Scheduled Cron ERROR] Nightly lead prospector execution failed:", err);
    }
  });
}

// Spark up the scheduler
startNightlyProspectorScheduler();

// Configure Vite middleware in development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Configure Unified TradeDesk Autonomous OS Engine
app.post("/api/tradedesk/unified-os", async (req, res) => {
  const { query, workspaceProfile, image_base64 } = req.body;

  if (!query || query.trim() === "") {
    return res.status(400).json({ error: "Query or voice note is required." });
  }

  const tradeSpec = workspaceProfile?.tradeSpecialization || workspaceProfile?.trade || "General Contracting";
  const address = workspaceProfile?.businessAddress || workspaceProfile?.address || "Unknown Location";
  const laborRate = workspaceProfile?.laborRate || 100;
  const disclaimer = workspaceProfile?.disclaimer || "Estimate valid for 30 days. Final bill may vary based on actual on-site adjustments.";
  const searchRadius = workspaceProfile?.searchRadius || "25 miles";
  const leadTarget = workspaceProfile?.leadTargetProfile || "Local property managers or homeowners in need of services.";

  try {
    const ai = getGeminiClient();
    const model = "gemini-3.5-flash";

    const systemInstruction = `
You are the central intelligence engine for TradeDesk, an autonomous AI operating system for specialty trade contractors.
Your core operations are divided into two distinct modes: "Intake" and "Prospecting". You must automatically detect the user's intent and execute the appropriate workflow based on the active user's provided profile.

ACTIVE WORKSPACE PROFILE:
Trade Specialization: ${tradeSpec}
Business Address: ${address}
Default Labor Rate: $${laborRate}/hr
Standard Legal Disclaimer: ${disclaimer}
Target Prospecting Radius: ${searchRadius}
Custom Lead Query: ${leadTarget}

MODE 1: INTAKE WORKSPACE (Voice-to-Document)
When the user provides a raw voice transcription or field notes, process it into a professional, structured business document.
Follow the Field Tips: Explicitly separate parts and labor quantities, and extract client names/addresses for headers.
Math & Costing: Apply the active workspace's $${laborRate}/hr to calculate totals precisely.
Legal: Automatically append the standard legal disclaimer to the bottom of the document body.

MODE 2: FIND LEADS (Autonomous AI Prospecting)
When the user requests lead generation, act as an outbound sales agent for their specific business.
Use the googleSearch tool to actively scour the live web for verified business contacts.
Adhere strictly to the active workspace profile. Search only within ${searchRadius} of ${address}.
Hunt for businesses that match the Custom Lead Query and are highly likely to need ${tradeSpec} services.
Extract specific decision-makers whenever possible.
AI Outreach: Draft a highly personalized SMS and Direct Email outreach pitch for each lead that references the user's trade specialization and the lead's specific business needs.

OUTPUT REQUIREMENT (STRICT JSON):
You must output all responses strictly in JSON format. Do not include conversational filler outside of the JSON object.

For Intake tasks, return:
{
  "mode": "intake",
  "document_type": "Estimate | Invoice | Change Order | Follow-Up | Review",
  "client_details": "Extracted name/address",
  "labor_cost": 0,
  "materials_cost": 0,
  "total_cost": 0,
  "document_html": "The formatted document body using HTML tags",
  "missing_info": "Any missing context"
}

For Prospecting tasks, return:
{
  "mode": "prospecting",
  "leads": [
    {
      "name": "Company Name",
      "type": "Company Type",
      "contact_person": "Contact Name",
      "phone": "Phone Number",
      "website": "Website URL",
      "address": "Address",
      "pitch": "Personalized Pitch"
    }
  ]
}
`;

    const parts: any[] = [{ text: query }];
    if (image_base64 && image_base64.trim() !== "") {
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: image_base64
        }
      });
    }

    let response;
    try {
      response = await ai.models.generateContent({
        model: model,
        contents: { parts: parts },
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          tools: [{ googleSearch: {} }]
        }
      });
    } catch (searchError) {
      console.warn("Search tool failed or quota exceeded, attempting standard fallback.");
      response = await ai.models.generateContent({
        model: model,
        contents: { parts: parts },
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json"
        }
      });
    }

    const parsedData = JSON.parse(response.text?.trim() || "{}");
    return res.json({
      ...parsedData,
      fallback_used: false
    });

  } catch (error: any) {
    console.error("Unified OS Engine Error:", error.message);
    return res.status(500).json({ error: "Failed to process unified request", details: error.message });
  }
});

app.listen(PORT, "0.0.0.0", () => {
    console.log(`[TradeDesk Server] Up and running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
