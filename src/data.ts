export interface VoiceNoteTemplate {
  id: string;
  trade: string;
  taskType: "estimate" | "follow_up" | "invoice" | "review_request" | "change_order" | "detect";
  label: string;
  description: string;
  transcript: string;
}

export const TRANSCRIPT_TEMPLATES: VoiceNoteTemplate[] = [
  {
    id: "plumbing-estimate",
    trade: "Plumbing",
    taskType: "estimate",
    label: "Water Heater Replace (Estimate)",
    description: "Estimating parts, labor, and checking chimney ventilation.",
    transcript: "Yeah so for the residential job on Elm street, we're gonna need to replace the water heater. It's safe to say it'll take about 4 hours of labor, let's charge like $120 an hour for that. The heater itself is gonna be $850. Then we need the fittings and pipes, call it $75. Oh, and make sure we check the ventilation chimney too, might need a few extra screws but that's whatever. Let me know what you think."
  },
  {
    id: "electrical-follow-up",
    trade: "Electrical",
    taskType: "follow_up",
    label: "Panels Site Visit (Follow-Up)",
    description: "Brief site status report for homeowner and booking notice.",
    transcript: "Hey Mrs. Gable, this is Dave from Premier Plumbing and Electric. Just wanted to say thanks for letting us inspect the radiator and circuit panels system today. We found that the main breaker valve has a slow leak and we need to order a new gasket as well. I'm going to put together an official bid and email it over to you tomorrow evening. Call or text if you have any questions."
  },
  {
    id: "framing-invoice",
    trade: "Carpentry & Framing",
    taskType: "invoice",
    label: "Garage Joists Done (Invoice)",
    description: "Post-job billing log including structural beams and trash hauling.",
    transcript: "Alright, the job at Miller's property is done. We spent 5 hours replacing those ceiling joists in the garage. Let's bill them 5 hours at $95 an hour. We used two 2x10 structural beams, that was $120 total. And a box of heavy framing nails for $25. Also we hauled away the old broken timber, let's add a debris disposal fee of $50 for that."
  },
  {
    id: "painting-review",
    trade: "Painting",
    taskType: "review_request",
    label: "Master Bedroom painting (Review)",
    description: "Polite and personal text template requesting a review rating.",
    transcript: "Hey Mark, we just finished up painting the master bedroom today. Hope you love how the accent wall turned out. Since you were so great to work with, would you mind taking thirty seconds to leave us a quick review on our Google Business page? It really helps us out a ton."
  },
  {
    id: "renovation-change-order",
    trade: "Bath & Kitchen Renovations",
    taskType: "change_order",
    label: "Custom Quartz Upgrade (Change Order)",
    description: "Contract amendment upgrading standard laminate countertops.",
    transcript: "For the kitchen remodel at the Patterson house, they decided they want to expand the island countertop. They want to upgrade to Calacatta quartz instead of the standard laminate we had in the contract. This means we have to order a larger slab, which is an extra $1,200 for the material, and we'll need an extra 3 hours of fabricator labor at $110 an hour, plus an extra helper for mounting for an hour at $80. The original scope was just the laminate wrap around the L-shape."
  },
  {
    id: "landscaping-auto",
    trade: "Landscaping",
    taskType: "detect",
    label: "Sod and Mulching (Auto-Detect)",
    description: "Verbal site note for auto-classification by Gemini.",
    transcript: "Hey there! We completed the backyard cleanup today on Pine Road. Spread 4 yards of premium hemlock mulch for $240 and laid 2 pallets of fresh Kentucky Bluegrass sod which was $350. Labor was 3 hours at $80 an hour. Everything is looks beautiful. Let's send them a final bill summary for this work. Thanks!"
  }
];

export interface ContractorTip {
  title: string;
  content: string;
}

export const CONTRACTOR_TIPS: ContractorTip[] = [
  {
    title: "Mention Numbers Separately",
    content: "When recording voice notes, state parts costs, labor hours, and hourly fees clearly so they get recognized as line items."
  },
  {
    title: "Confirm Client Names",
    content: "Include the owner's name or street address in the note. Gemini will use it to pre-fill headers and estimate titles."
  },
  {
    title: "Specify Special Conditions",
    content: "Mention specific limitations like 'Estimate valid for 15 days' or 'Needs structural engineer signature' to append custom clauses."
  }
];
