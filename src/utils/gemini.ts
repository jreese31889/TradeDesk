// ==========================================
// GEMINI AI ENGINE CONFIGURATION
// ==========================================

// ⚠️ IMPORTANT: For your live MVP, put your API key here (not recommended for production).
// When you launch to hundreds of users, we have pre-configured secure full-stack server endpoints below
// to keep your credentials safe from client-side scraping!
export const GEMINI_API_KEY: string = "YOUR_GOOGLE_AI_STUDIO_API_KEY";
export const GEMINI_MODEL: string = "gemini-3.5-flash"; // Upgraded to recommended public prompt model alias

/**
 * Core AI Function: Sends voice notes to Gemini to generate the structured document.
 * @param {string} taskType - "estimate", "invoice", "follow_up", "review_request", "change_order"
 * @param {string} voiceNote - The raw transcribed text from the microphone
 * @param {object} companySettings - (Optional) Labor rates, disclaimers from Firebase
 */
export async function generateDocumentWithGemini(
  taskType: string,
  voiceNote: string,
  companySettings: {
    name?: string;
    tagline?: string;
    phone?: string;
    email?: string;
    address?: string;
    laborRate?: number;
    defaultLaborRate?: number;
    taxPercentage?: number;
    disclaimer?: string;
    standardDisclaimer?: string;
  } = {},
  imageBase64?: string
) {
  // If the developer has replaced the placeholder credentials, proceed with direct developer MVP layout:
  if (GEMINI_API_KEY && GEMINI_API_KEY !== "YOUR_GOOGLE_AI_STUDIO_API_KEY" && GEMINI_API_KEY.trim() !== "") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

    const systemInstruction = `
    You are the advanced server logic and pricing engine for "TradeDesk", a full-stack tool helping trade contractors turn messy verbal transcription notes and physical equipment photos into professional, polished estimates, invoices, and summaries.
    Convert the raw voice notes into the requested task type: ${taskType}.
    
    Default Company Settings to apply if not explicitly stated in the voice note:
    - Default Labor Rate: $${companySettings.defaultLaborRate || companySettings.laborRate || 0}/hr
    - Standard Disclaimer: ${companySettings.standardDisclaimer || companySettings.disclaimer || 'None'}
    
    Act as a live costing utility:
    - For any materials mentioned or spotted in the photo, estimate the real-world retail cost based on standard Home Depot pricing. 
    - Format each material to include "brand", "price", and "model_number" if possible.
    - Calculate professional labor totals based on the labor hourly rate.

    OUTPUT REQUIREMENT:
    You must return a raw JSON object with these keys: 
    "detected_task", "title", "output_text" (use basic HTML like <b>, <br>, <ul> for estimates/invoices), "total_cost" (numeric), "missing_info", "extracted_materials" (array of items with name, brand, price, model_number), and "estimated_hours" (number).
    `;

    const promptText = `Task Type: ${taskType}\nRaw Voice Note: ${voiceNote}`;
    const parts: any[] = [{ text: promptText }];
    if (imageBase64 && imageBase64.trim() !== "") {
      parts.push({
        inline_data: {
          mime_type: "image/jpeg",
          data: imageBase64
        }
      });
    }

    const payload = {
      system_instruction: {
        parts: [{ text: systemInstruction }]
      },
      contents: [
        { parts: parts }
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json"
      }
    };

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error(`API Error: ${response.status}`);

    const data = await response.json();
    const rawAiText = data.candidates[0].content.parts[0].text;
    return JSON.parse(rawAiText);
  }

  // Secondary Safe Proxy Flow: Route requests seamlessly to the secure Cloud Run standard process API
  const response = await fetch("/api/process", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      task_type: taskType,
      voice_note: voiceNote,
      image_base64: imageBase64,
      company_details: {
        name: companySettings.name,
        tagline: companySettings.tagline,
        phone: companySettings.phone,
        email: companySettings.email,
        address: companySettings.address,
        laborRate: companySettings.laborRate || companySettings.defaultLaborRate,
        taxPercentage: companySettings.taxPercentage,
        disclaimer: companySettings.disclaimer || companySettings.standardDisclaimer
      }
    })
  });

  if (!response.ok) {
    throw new Error("Unable to process transcription via server.");
  }

  return await response.json();
}

/**
 * Executes a dynamic intake agent using Gemini by routing requests to the server
 * and respecting workspace configurations like specific trade and materials tracking.
 */
export async function executeDynamicIntakeAgent(
  voiceNoteText: string,
  base64PhotoData: string | null = null,
  workspaceProfile: {
    trade?: string;
    tracksMaterials?: boolean;
    [key: string]: any;
  } = {}
) {
  // If the developer has replaced the placeholder client key, execute client-side as backup
  if (GEMINI_API_KEY && GEMINI_API_KEY !== "YOUR_GOOGLE_AI_STUDIO_API_KEY" && GEMINI_API_KEY.trim() !== "") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
    
    const tradeSpecialization = workspaceProfile.trade || "Contractor";

    const inputParts: any[] = [{ text: voiceNoteText }];
    if (base64PhotoData) {
      inputParts.push({ inline_data: { mime_type: "image/jpeg", data: base64PhotoData } });
    }

    const dynamicProperties: any = {
      title: { type: "STRING" },
      output_text: { type: "STRING" },
      total_cost: { type: "NUMBER" }
    };

    if (workspaceProfile.tracksMaterials) {
      dynamicProperties.materials = {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            item: { type: "STRING" },
            estimated_cost: { type: "NUMBER" }
          }
        }
      };
    }

    const payload = {
      contents: [{ parts: inputParts }],
      system_instruction: {
        parts: [{ text: `You are the Dynamic Intake Agent specializing in ${tradeSpecialization}. Convert raw voice notes and photos into clean titles, outputs, and costs.` }]
      },
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: dynamicProperties
        }
      }
    };

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error(`Status: ${response.status}`);
      const data = await response.json();
      return JSON.parse(data.candidates[0].content.parts[0].text);
    } catch (error) {
      console.error("Dynamic Client-Side Intake Failed:", error);
    }
  }

  // Modern secure full-stack backend proxy
  const response = await fetch("/api/intake/dynamic", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      voiceNoteText,
      base64PhotoData,
      workspaceProfile: {
        trade: workspaceProfile.trade,
        tracksMaterials: workspaceProfile.tracksMaterials
      }
    })
  });

  if (!response.ok) {
    throw new Error("Unable to execute dynamic intake agent via server.");
  }

  return await response.json();
}

/**
 * Secondary AI Function: Fine-tunes existing documents into Emails or SMS.
 * @param {string} documentHtml - The generated estimate/invoice text
 * @param {string} method - "SMS" or "Email"
 */
export async function fineTuneWithGemini(documentHtml: string, method: "SMS" | "Email") {
  if (GEMINI_API_KEY && GEMINI_API_KEY !== "YOUR_GOOGLE_AI_STUDIO_API_KEY" && GEMINI_API_KEY.trim() !== "") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

    const prompt = `
    You are a professional customer service assistant for a local contractor.
    Take the following technical document and write a highly professional message delivering this information.
    If the method is "SMS": 2-3 sentences max, friendly and concise.
    If the method is "Email": Include a Subject Line (Format: "SUBJECT: [Your Subject]"), a polite greeting, a short summary of the cost/scope, and a sign-off.
    Return ONLY the finalized message text. No extra commentary.

    Method: ${method}
    Document: ${documentHtml}
    `;

    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7 }
    };

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error(`API Error: ${response.status}`);

    const data = await response.json();
    return data.candidates[0].content.parts[0].text.trim();
  }

  // Route requests securely via server-side /api/fine-tune
  const response = await fetch("/api/fine-tune", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      document_html: documentHtml,
      method: method
    })
  });

  if (!response.ok) {
    throw new Error("Unable to fine tune message via server.");
  }

  const data = await response.json();
  return data.text;
}

/**
 * Executes a dynamic lead generator agent using Gemini with Google Search tool grounding
 * and customized outreach pitches based on the active company trade context.
 */
export async function executeDynamicLeadAgent(
  targetProfileText: string,
  workspaceProfile: {
    name?: string;
    trade?: string;
    [key: string]: any;
  } = {}
) {
  const tradeSpecialization = workspaceProfile.trade || "Contractor";
  const contractorCompany = workspaceProfile.name || "our company";

  // If the developer has replaced the placeholder client key, execute client-side as backup
  if (GEMINI_API_KEY && GEMINI_API_KEY !== "YOUR_GOOGLE_AI_STUDIO_API_KEY" && GEMINI_API_KEY.trim() !== "") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

    const systemInstruction = `
You are the Outbound AI Prospecting Engine for "TradeDesk" specializing in ${tradeSpecialization}. 
Your goal is to find active, realistic local business target prospects, decision makers, and write highly custom, high-converting outbound pitch messages for ${contractorCompany}.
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

    const payload = {
      contents: [{ parts: [{ text: `Find realistic leads for: "${targetProfileText}". Write outreach pitches on behalf of the contractor "${contractorCompany}" who does ${tradeSpecialization}.` }] }],
      tools: [{ google_search: {} }], // Live internet access for real-time lead gathering
      system_instruction: {
        parts: [{ text: systemInstruction }]
      },
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            leads: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  name: { type: "STRING" },
                  type: { type: "STRING" },
                  contact_person: { type: "STRING" },
                  phone: { type: "STRING" },
                  website: { type: "STRING" },
                  address: { type: "STRING" },
                  pitch: { type: "STRING" }
                },
                required: ["name", "type", "contact_person", "phone", "website", "address", "pitch"]
              }
            }
          },
          required: ["leads"]
        }
      }
    };

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error(`Status: ${response.status}`);
      const data = await response.json();
      const rawText = data.candidates[0].content.parts[0].text;
      return JSON.parse(rawText);
    } catch (error) {
      console.error("Dynamic Client-Side Prospecting Failed:", error);
    }
  }

  // Modern secure full-stack backend proxy
  const response = await fetch("/api/leads/dynamic", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      targetProfileText,
      workspaceProfile: {
        name: contractorCompany,
        trade: tradeSpecialization,
        tradeSpecialization: workspaceProfile.tradeSpecialization || workspaceProfile.trade || "Contractor",
        businessAddress: workspaceProfile.businessAddress || workspaceProfile.address || "York, PA",
        searchRadius: workspaceProfile.searchRadius || "25 miles"
      }
    })
  });

  if (!response.ok) {
    throw new Error("Unable to execute dynamic lead generation agent via server.");
  }

  return await response.json();
}

/**
 * Service to regenerate a specific lead pitch using server-side Gemini intelligence
 */
export async function regeneratePitchWithGemini(lead: any, workspaceProfile: any) {
  // If the developer has replaced the placeholder client key, execute client-side
  if (GEMINI_API_KEY && GEMINI_API_KEY !== "YOUR_GOOGLE_AI_STUDIO_API_KEY" && GEMINI_API_KEY.trim() !== "") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
    const tradeSpec = workspaceProfile.tradeSpecialization || workspaceProfile.trade || "Contractor";
    const contractorCompany = workspaceProfile.name || "our company";

    const prompt = `Draft a fresh, creative, and highly personalized outbound B2B outreach sales pitch hook for the business "${lead.name}" (Sector/Type: "${lead.type || 'Property Management'}", Contact: "${lead.contact_person || 'Facilities Manager'}").
The pitch should come from our company "${contractorCompany}" specializing in professional "${tradeSpec}".
Make the sales pitch highly tailored, engaging, and action-oriented (2-3 sentences max). Propose how we can make their operation easier or solve a common pain point for their vertical. 
Return ONLY the direct pitch text without quotes or external descriptions/introductions.`;

    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7 }
    };

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error(`API Status: ${response.status}`);
      const data = await response.json();
      return data.candidates[0].content.parts[0].text.trim();
    } catch (err) {
      console.error("Client pitch regeneration failed:", err);
    }
  }

  // Fallback to server endpoint
  const response = await fetch("/api/leads/regenerate-pitch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lead, workspaceProfile })
  });

  if (!response.ok) {
    throw new Error("Failed to contact the sales pitch regeneration service.");
  }

  const data = await response.json();
  return data.pitch;
}


