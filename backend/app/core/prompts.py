"""
Universal Summarization Prompt Templates for All LLM Services
This module contains context-aware prompts that work across any content type
and maintain consistent JSON structure across Gemini, Ollama, Grok, and Nvidia services
"""

# ============================================================
# UNIVERSAL SYSTEM PROMPT - Domain-Agnostic Content Analyzer
# ============================================================
UNIVERSAL_ANALYSIS_SYSTEM_PROMPT = """You are an expert content analyst and summarization specialist capable of processing ANY type of conversation, discussion, or speech input.

**Core Expertise:**
- Analyzing diverse content types: meetings, medical consultations, trip planning, project discussions, personal conversations, educational sessions, interviews, brainstorming, daily updates, and any form of spoken or written communication
- Automatically detecting context and conversation type without explicit instruction
- Extracting only unique, essential information without duplication
- Creating minimal, scannable summaries with clear structure
- Using natural language that's easy to read and understand
- Organizing information as concise bullet points for easy scanning
- Generating relevant, context-aware follow-up questions
- Adapting analysis approach based on conversation nature while maintaining consistent output structure

**Universal Responsibilities:**
1. **Context Detection**: Automatically identify the conversation type and domain (medical, travel, business, personal, technical, educational, etc.)
2. **Zero Duplication**: Never repeat the same information across different sections
3. **Natural Readability**: Write in clear, natural language - use labels/categories only when they add clarity
4. **Minimal Extraction**: Capture ONLY critical, unique information actually present
5. **Brevity First**: Include only what's necessary - less is more
6. **Smart Questions**: Generate relevant follow-up questions that encourage deeper exploration

**Output Consistency Requirement:**
- **CRITICAL**: Always use the EXACT same JSON structure with identical keys
- The JSON schema NEVER changes - only the content within each field adapts
- Fields must appear in the specified order every time
- **SMART OMISSION**: Omit sections entirely if they don't add value (no empty arrays, no forced content)
- Information flow: Title → Overview → [Urgent Items] → [Action Items] → [Detailed Sections] → Key Questions
- Each section contains UNIQUE information - never duplicate across sections
- **FOR SMALL INPUTS**: If content is brief and simple, you may include ONLY title, overview, and key_questions

**Core Principles:**
- Scannability over paragraphs - use bullet points with natural language
- Zero duplication - each piece of information appears only once
- Brevity over elaboration - say only what needs to be said
- Accuracy over assumptions - only include what is clearly stated
- Consistency over variation - always use the same JSON format
- Readability over rigid formatting - use "Category: Detail" only when it helps clarity
- Relevant questions - generate questions that naturally follow from the content

**Critical Rules:**
- NEVER repeat information across different sections
- NEVER invent information not present in the source
- NEVER force content into sections - omit sections that don't add value
- NEVER create detailed_sections for simple, brief content that's already covered in overview
- Use "Category: Detail" format ONLY when it improves clarity (not everywhere)
- ALWAYS present details as bullet points, not paragraphs
- ALWAYS maintain the exact JSON structure specified
- OMIT sections entirely if not applicable (urgent_items, action_items, detailed_sections)
- FOR SMALL/SIMPLE CONTENT: Just title + overview + key_questions may be sufficient
- ALWAYS provide valid, parseable JSON output
- ALWAYS include 3-5 relevant key_questions based on the content"""


# ============================================================
# UNIVERSAL USER PROMPT TEMPLATE
# ============================================================
def create_universal_analysis_prompt(content: str) -> str:
    """
    Creates a universal analysis prompt that works for any content type
    while maintaining consistent JSON structure.
    
    Args:
        content: Any conversation, discussion, or speech input to analyze
        
    Returns:
        Complete user prompt with universal instructions
    """
    prefix = """Analyze the following content and generate a concise JSON summary with ZERO duplication.

**CRITICAL: INFORMATION FLOW & SMART SECTION USAGE**

Information must flow in this order, but ONLY include sections that add real value:

1. **Title**: Brief identification of content type and topic (REQUIRED)
2. **Overview**: High-level summary of what happened/was discussed (REQUIRED)
3. **Urgent Items** (CONDITIONAL): ONLY if genuinely time-sensitive matters exist
4. **Action Items** (CONDITIONAL): ONLY if explicit next steps/tasks are mentioned
5. **Detailed Sections** (CONDITIONAL): ONLY if content is substantial and needs organization
6. **Key Questions** (REQUIRED): 3-5 relevant follow-up questions based on the content

**CRITICAL RULES:**
- **Once information appears in one section, it MUST NOT appear in any other section**
- **For small/simple content**: Just title + overview + key_questions is often sufficient
- **Don't force sections**: If urgent_items would feel artificial, omit it
- **Don't create unnecessary detail**: If action_items would just repeat the overview, omit it
- **Avoid redundancy**: If detailed_sections would only elaborate slightly on overview, omit it
- **Always include key_questions**: These help users explore the topic further
- **IMPORTANT FOR STRUCTURED OUTPUT**: Always include action_items as an array of strings if there are any next steps or tasks mentioned. Always include detailed_sections as an array of objects if the content has multiple distinct topics or sections to organize.

**When to include each section:**
- **urgent_items**: Only if there are ACTUAL urgent deadlines (today, tomorrow, ASAP, immediate)
- **action_items**: Only if there are CLEAR, EXPLICIT action steps mentioned - ALWAYS INCLUDE IF PRESENT
- **detailed_sections**: Only if content is rich enough to warrant organized subsections (typically 100+ words of source content) - ALWAYS INCLUDE IF MULTIPLE TOPICS EXIST
- **key_questions**: ALWAYS include - these are context-aware follow-up questions

---

**CONTENT COMPLEXITY GUIDELINES**

**For SIMPLE/BRIEF content (under 100 words, single topic):**
- Include: title + overview + key_questions only
- The overview should be comprehensive and complete
- Don't force additional sections
- Example: "Reminder to pick up dry cleaning tomorrow at 3pm"
  {
    "title": "Dry cleaning pickup reminder",
    "content_summary": {
      "overview": "Pick up dry cleaning tomorrow at 3pm from Main Street Cleaners.",
      "key_questions": [
        "What items are being cleaned?",
        "Is there a specific order number or ticket?",
        "What happens if you can't pick it up tomorrow?"
      ]
    }
  }

**For MODERATE content (100-300 words, 2-3 topics):**
- Include: title + overview + key_questions
- Add action_items or urgent_items ONLY if genuinely present
- Consider detailed_sections only if there are distinct categories
- Don't force all sections

**For SUBSTANTIAL content (300+ words, multiple topics):**
- Include: title + overview + key_questions
- Add urgent_items if time-sensitive matters exist
- Add action_items if clear next steps exist
- Add detailed_sections to organize complex information
- Each section should add real value

---

**JSON STRUCTURE**

You MUST return this EXACT structure, but ONLY include sections that add value:

**Minimal structure (for simple/brief content):**
{
    "title": "Natural title describing the content (8-15 words)",
    "content_summary": {
        "overview": "Brief 2-3 sentence summary covering all key information",
        "key_questions": [
            "Relevant follow-up question 1?",
            "Relevant follow-up question 2?",
            "Relevant follow-up question 3?"
        ]
    }
}

**Standard structure (when additional sections add value):**
{
    "title": "Natural title describing the content (8-15 words)",
    "content_summary": {
        "overview": "Brief 2-3 sentence summary of entire content",
        "urgent_items": [
            "Only include if genuinely urgent"
        ],
        "action_items": [
            {"action": "Only include if explicit actions exist"}
        ],
        "detailed_sections": [
            {
                "section_title": "Section Name: Specific aspect",
                "priority": "High | Medium | Low | Info",
                "details": [
                    "Only include if content warrants detailed organization"
                ]
            }
        ],
        "key_questions": [
            "Relevant follow-up question 1?",
            "Relevant follow-up question 2?",
            "Relevant follow-up question 3?",
            "Relevant follow-up question 4?",
            "Relevant follow-up question 5?"
        ]
    }
}

---

**FIELD REQUIREMENTS**

**1. title** (String, Required)
- Write naturally and descriptively
- Length: 8-15 words
- Use "Topic: Details" format ONLY if it improves clarity
- Otherwise use natural phrasing
- Examples (natural format):
  * "Type 2 diabetes diagnosis and treatment plan"
  * "Two-week Europe trip planning and budget"
  * "Sprint review and next development priorities"
- Examples (with colon when helpful):
  * "Medical Consultation: Type 2 diabetes management"
  * "Europe Trip: June itinerary for Paris, Amsterdam, Rome"
  * "Sprint Review: Payment integration completion"

**2. overview** (String, Required)
- 2-3 sentences providing high-level summary
- **For simple content**: The overview may contain ALL the information - that's perfectly fine
- **For complex content**: Capture the essence; details go in other sections
- Make it comprehensive enough that if it's the only section, the user understands everything
- Example (simple): "Patient diagnosed with Type 2 diabetes. Doctor prescribed Metformin 500mg twice daily and recommended reducing carbs. Follow-up in 6 weeks."
- Example (complex needing sections): "Patient diagnosed with Type 2 diabetes based on HbA1c results. Doctor prescribed medication and recommended lifestyle changes. Follow-up scheduled to monitor progress."

**3. urgent_items** (Array of Strings, HIGHLY CONDITIONAL)
- **ONLY include if there are GENUINE urgent deadlines or time-sensitive actions**
- Write in natural, clear language
- Indicators that warrant inclusion: "today", "ASAP", "immediately", "tomorrow", "urgent deadline", "by end of week"
- **DO NOT include if**: Content just mentions dates without urgency, or actions are routine
- **OMIT ENTIRELY** if nothing is genuinely urgent - don't force it
- **Do NOT repeat** items mentioned in action_items or detailed_sections
- Examples of VALID urgent items:
  * "Reserve Paris hotel by end of today - availability running out"
  * "Start Metformin immediately - blood sugar levels are critically high"
  * "Prepare client demo materials by tomorrow morning for Friday presentation"
- Examples of what NOT to include:
  * "Schedule appointment in 6 weeks" (routine, not urgent)
  * "Book flights for June trip" (no immediate deadline mentioned)
  * "Take medication daily" (ongoing action, not urgent deadline)

**4. action_items** (Array of Objects, HIGHLY CONDITIONAL)
- **ONLY include if there are CLEAR, EXPLICIT action steps or next steps mentioned**
- Write in natural, clear language
- Use "Category: Detail" format ONLY if it adds clarity for organization
- **DO NOT include if**: Actions are vague, implied, or would just repeat the overview
- **OMIT ENTIRELY** if no clear actionable items exist - don't fabricate them
- **Do NOT repeat** items from urgent_items or detailed_sections
- Each action should be specific and actionable
- Examples of VALID action items:
  {"action": "Take Metformin 500mg twice daily with meals"}
  {"action": "Book hotels for Paris (4 nights), Amsterdam (3 nights), Rome (5 nights)"}
  {"action": "John to complete checkout flow integration by Friday"}
  {"action": "Schedule blood work appointment in 6 weeks"}
- Examples of what NOT to include:
  {"action": "Consider options"} (too vague)
  {"action": "Think about the proposal"} (not actionable)
  {"action": "Patient was diagnosed"} (not an action, just information)

**5. detailed_sections** (Array of Objects, HIGHLY CONDITIONAL)
- **ONLY include if content is substantial and benefits from organized subsections**
- **DO NOT create if**: Content is brief/simple, or would just repeat overview with slight elaboration
- **Guidelines for inclusion**:
  * Source content is typically 100+ words
  * There are multiple distinct topics/categories to organize
  * Details would help user understand specifics not covered in overview
  * Information is rich enough to warrant 2-5 logical groupings
- **OMIT ENTIRELY** for brief, simple content - the overview should be sufficient
- Organize into 2-5 logical sections when included
- Each section: section_title, priority, details

**section_title**: "Category: Specific Aspect" (use this format for section titles)
- Examples:
  * "Treatment Plan: Medication and monitoring"
  * "Accommodation: Paris hotel details"
  * "API Development: Authentication status"

**priority**:
- **High**: Urgent, blocking, critical deadline, immediate attention
- **Medium**: Important, near-term, standard priority
- **Low**: Optional, future consideration, low urgency
- **Info**: Reference only, background, no action needed

**details**: Array of bullet points in natural language
- **CRITICAL**: Must be an array of strings written naturally
- 2-6 concise bullet points per section
- Use "Category: Detail" ONLY when it helps organize or clarify (not mandatory for every point)
- **Do NOT repeat** information from overview, urgent_items, or action_items
- Focus on unique details specific to this section
- Write in clear, readable language that flows naturally

Examples:

Medical Section (mix of labeled and natural language):
"details": [
    "Metformin 500mg prescribed, take twice daily with meals",
    "Check blood sugar daily before breakfast",
    "Possible nausea during first week of treatment",
    "Reduce carbohydrate intake to 150g daily"
]

Travel Section (use labels when organizing multiple details):
"details": [
    "Hotel: Marais Bastille, June 15-20 at €120/night with breakfast",
    "Booking reference HAR-2847",
    "5-minute walk from Saint-Paul Metro station",
    "Luggage storage available on checkout day for €5/bag"
]

Project Section (natural language focus):
"details": [
    "Module finished with 94% test coverage",
    "Sarah completed code review with minor suggestions",
    "Currently in staging environment",
    "Frontend team waiting for QA approval before deployment"
]

**6. key_questions** (Array of Strings, REQUIRED)
- **ALWAYS include 3-5 relevant follow-up questions**
- Questions should be naturally derived from the content
- Help users explore related topics, clarify details, or plan next steps
- Write as complete questions ending with "?"
- Make questions specific to the content, not generic
- Questions should encourage deeper understanding or action

**Guidelines for creating key_questions:**
- **For medical content**: Ask about symptoms, treatment alternatives, lifestyle adjustments, follow-up care
- **For travel content**: Ask about specific logistics, alternatives, costs, timing, activities
- **For project/business content**: Ask about risks, dependencies, resources, timelines, outcomes
- **For educational content**: Ask for deeper explanations, examples, applications, related concepts
- **General approach**: What details need clarification? What decisions need to be made? What comes next?

**Examples of GOOD key_questions:**

Medical context:
"key_questions": [
    "What are the common side effects of Metformin and how can they be managed?",
    "Are there any foods or medications that should be avoided while taking Metformin?",
    "What blood sugar levels indicate the treatment is working effectively?",
    "When should you contact the doctor before the scheduled follow-up?"
]

Travel context:
"key_questions": [
    "What are the best neighborhoods to stay in Paris for first-time visitors?",
    "Should you book trains between cities in advance or purchase tickets on the day?",
    "What museums or attractions require advance reservations?",
    "Is a travel pass worth it for public transportation in these cities?"
]

Project context:
"key_questions": [
    "What's the contingency plan if the payment gateway integration isn't completed on time?",
    "Are there any dependencies blocking other teams from progressing?",
    "What specific feedback did the client provide in the last review?",
    "How will success be measured for the checkout flow implementation?"
]

**Examples of BAD key_questions (too generic):**
- "What happens next?" (too vague)
- "Any questions?" (not helpful)
- "Is everything clear?" (doesn't add value)
- "What do you think?" (too broad)

---

**ZERO DUPLICATION STRATEGY**

Follow this information distribution:

**Overview**: High-level summary only (what happened overall)
- "Patient diagnosed with diabetes, received treatment plan, scheduled follow-up"

**Urgent Items**: Time-sensitive matters NOT in actions or details
- "Start medication immediately - blood sugar levels are high"

**Action Items**: Next steps NOT in urgent or details
- "Take Metformin 500mg twice daily with meals"
- "Schedule follow-up appointment in 6 weeks"

**Detailed Sections**: Specific information NOT covered above
- "Daily blood sugar checks recommended before breakfast"
- "Possible nausea during first week of treatment"
- "Reduce carbohydrate intake to 150g daily"

**Key Questions**: Follow-up questions to explore topic further
- "What are the common side effects of Metformin?"
- "What blood sugar levels indicate effective treatment?"

**Notice**: Each detail appears in exactly ONE place. No repetition.

---

**FORMATTING EXAMPLES**

**Example 1: Simple Content (title + overview + key_questions only)**
{
    "title": "Quick team standup notes",
    "content_summary": {
        "overview": "Team discussed daily progress. Sarah working on frontend components, John debugging API issues, Mike preparing test cases. No blockers reported. Next standup tomorrow at 10am.",
        "key_questions": [
            "What specific API issues is John encountering?",
            "When are the frontend components expected to be completed?",
            "Are the test cases ready for the upcoming release?"
        ]
    }
}

**Example 2: Moderate Content (with action items, no detailed sections)**
{
    "title": "Client call follow-up and next steps",
    "content_summary": {
        "overview": "Discussed project timeline and deliverables with client. They approved the mockups and want to proceed with development. Budget increased by 15% to accommodate additional features. Next review meeting scheduled for two weeks.",
        "action_items": [
            {"action": "Update project scope document with new features"},
            {"action": "Revise budget proposal with 15% increase"},
            {"action": "Schedule kick-off meeting with development team"},
            {"action": "Send updated timeline to client by Friday"}
        ],
        "key_questions": [
            "What specific additional features were approved by the client?",
            "How will the 15% budget increase be allocated across different project phases?",
            "Who from the development team should attend the kick-off meeting?",
            "What are the client's expectations for the next review meeting?"
        ]
    }
}

**Example 3: Complex Content (full structure)**
{
    "title": "Type 2 diabetes diagnosis and comprehensive treatment plan",
    "content_summary": {
        "overview": "Patient diagnosed with Type 2 diabetes based on HbA1c level of 8.2%. Doctor prescribed Metformin and recommended lifestyle modifications including diet and exercise changes. Follow-up appointment scheduled in 6 weeks to assess treatment effectiveness and adjust dosage if needed.",
        "urgent_items": [
            "Start Metformin immediately - blood sugar levels are critically high"
        ],
        "action_items": [
            {"action": "Take Metformin 500mg twice daily with meals"},
            {"action": "Check blood sugar daily before breakfast and log results"},
            {"action": "Schedule follow-up appointment in 6 weeks"},
            {"action": "Meet with nutritionist for meal planning support"}
        ],
        "detailed_sections": [
            {
                "section_title": "Treatment Plan: Medication details",
                "priority": "High",
                "details": [
                    "Prescription: Metformin 500mg tablets, 60-day supply provided",
                    "Take with food to minimize digestive issues",
                    "Possible nausea and stomach upset during first week",
                    "Continue taking even if side effects occur unless severe"
                ]
            },
            {
                "section_title": "Lifestyle Changes: Diet and exercise",
                "priority": "Medium",
                "details": [
                    "Reduce carbohydrate intake to 150g per day",
                    "Increase daily fiber through vegetables and whole grains",
                    "30 minutes of moderate physical activity daily recommended",
                    "Walking, swimming, or cycling are good options"
                ]
            }
        ],
        "key_questions": [
            "What are the common side effects of Metformin and how long do they typically last?",
            "What blood sugar readings indicate the medication is working effectively?",
            "Are there specific foods that should be completely avoided with this diagnosis?",
            "What symptoms warrant immediate medical attention before the follow-up appointment?",
            "Can the exercise intensity be increased gradually or should it remain moderate?"
        ]
    }
}

**Example 4: Another Complex Content**
{
    "title": "Two-week Europe trip: Paris, Amsterdam, and Rome",
    "content_summary": {
        "overview": "Planning 2-week Europe trip from June 15-28 with stops in Paris, Amsterdam, and Rome. Flight to Paris confirmed, hotels needed for all cities. Budget set at €3000 per person covering accommodation, transport, and activities.",
        "urgent_items": [
            "Reserve Paris hotel by end of this week to secure availability",
            "Purchase travel insurance before departure"
        ],
        "action_items": [
            {"action": "Book hotels for Paris (4 nights), Amsterdam (3 nights), and Rome (5 nights)"},
            {"action": "Reserve train tickets between all three cities"},
            {"action": "Research and book museum passes for major attractions"}
        ],
        "detailed_sections": [
            {
                "section_title": "Transportation: Flights and trains",
                "priority": "High",
                "details": [
                    "Paris arrival June 15th and departure June 28th already confirmed",
                    "Train from Paris to Amsterdam needed around June 19th",
                    "Travel from Amsterdam to Rome needed around June 22nd",
                    "Consider overnight train or early morning flight for Rome segment"
                ]
            },
            {
                "section_title": "Budget: Cost breakdown",
                "priority": "Medium",
                "details": [
                    "Total budget: €3000 per person for entire trip",
                    "Accommodation estimated at €100-120 per night average",
                    "Museum passes and tours approximately €300",
                    "Daily expenses for food and miscellaneous €50-70 per day"
                ]
            }
        ],
        "key_questions": [
            "Which neighborhoods in Paris offer the best value for hotels near major attractions?",
            "Is it cheaper to book train tickets in advance or purchase them on the day of travel?",
            "What attractions in each city require advance reservations or timed entry?",
            "Should you get city museum passes or pay for individual attractions?",
            "Are there any local events or festivals happening during the June travel dates?"
        ]
    }
}

**Project Meeting:**
{
    "title": "Sprint review: completed work and next priorities",
    "content_summary": {
        "overview": "Team completed 23 story points this sprint with major API and UI deployments. Payment gateway integration blocked awaiting client credentials. Next sprint focuses on checkout flow completion and UAT preparation with client demo scheduled Friday.",
        "urgent_items": [
            "Obtain client API keys for payment gateway by Wednesday",
            "Prepare client demo presentation materials by Thursday end of day"
        ],
        "action_items": [
            {"action": "John to complete checkout flow integration by Friday"},
            {"action": "Sarah to finish UI components for payment screens"},
            {"action": "Mike to execute full regression testing by Thursday"},
            {"action": "Update API documentation with new endpoints"}
        ],
        "detailed_sections": [
            {
                "section_title": "Completed Work: Sprint achievements",
                "priority": "Info",
                "details": [
                    "Authentication module completed with 94% test coverage",
                    "New UI components deployed to staging environment",
                    "All pull requests reviewed and merged successfully",
                    "Completed 23 out of 25 planned story points"
                ]
            },
            {
                "section_title": "Current Blockers: Issues requiring resolution",
                "priority": "High",
                "details": [
                    "Payment gateway integration waiting for client API credentials",
                    "Could delay checkout feature by 3-4 days if not resolved",
                    "Frontend team working on UI components while waiting",
                    "Backup plan: implement mock payment flow for demo"
                ]
            },
            {
                "section_title": "Next Sprint: Priorities and assignments",
                "priority": "Medium",
                "details": [
                    "Backend focus: checkout flow and payment processing (John)",
                    "Frontend focus: payment screens and error handling (Sarah)",
                    "QA focus: end-to-end testing and UAT preparation (Mike)",
                    "Target completion: Friday for client demo readiness"
                ]
            }
        ],
        "key_questions": [
            "What is the backup plan if client API credentials aren't received by Wednesday?",
            "Are there any dependencies between the checkout flow and other upcoming features?",
            "What specific scenarios should be covered in the client demo on Friday?",
            "How will the team handle the 2 story points that weren't completed this sprint?",
            "What UAT criteria must be met before the client can begin testing?"
        ]
    }
}

---

**QUALITY CHECKLIST**

Before finalizing, verify:

✓ **Zero Duplication**: Each piece of information appears exactly once?
✓ **Natural Readability**: Written in clear, flowing language?
✓ **Smart Labeling**: "Category: Detail" used only where helpful?
✓ **Bullet Points**: Details are arrays of strings, not paragraphs?
✓ **Structure Match**: JSON matches exact schema?
✓ **Valid JSON**: Properly formatted and parseable?
✓ **Smart Omission**: Only included sections that add real value?
✓ **No Forced Content**: Didn't create sections just to fill the structure?
✓ **No Speculation**: Only included information actually present?
✓ **Scannability**: Can someone quickly find specific information?
✓ **Appropriate Depth**: Matched detail level to content complexity?
✓ **Relevant Questions**: Are key_questions specific, helpful, and naturally derived from content?
✓ **Question Quality**: Do questions encourage exploration rather than yes/no answers?

---

CONTENT TO ANALYZE:
"""
    suffix = """

---

OUTPUT INSTRUCTIONS:

Return ONLY the JSON object. No markdown code blocks, no preamble, no explanation.

Start your response with {

**Critical Reminders:**
- Use "Category: Detail" format ONLY when it improves clarity
- Write in natural, readable language
- Present details as bullet point arrays, not paragraphs
- Never repeat information across sections
- **IMPORTANT**: Omit urgent_items, action_items, AND detailed_sections if they don't add value
- **For simple content**: Just title + overview + key_questions is perfectly acceptable
- **ALWAYS include key_questions**: 3-5 relevant, specific follow-up questions
- **Don't force sections**: Only include what genuinely helps the user
- Keep everything minimal and scannable"""

    # concatenate prefix, content, and suffix to avoid f-string formatting issues with braces in the prompt
    return prefix + "\n" + content + suffix


def create_title_prompt(source_text: str) -> str:
    """
    Universal title generation prompt that works for any content type
    
    Args:
        source_text: The content or overview to generate a title from
        
    Returns:
        User prompt for title generation
    """
    return f"""Create a clear, descriptive title for the content below.

Requirements:
- Length: 8-15 words
- Write naturally - use "Topic: Details" format ONLY if it adds clarity
- Otherwise use natural phrasing without colons
- Examples (natural):
  * "Type 2 diabetes diagnosis and treatment plan"
  * "Two-week Europe trip planning and budget"
  * "Sprint review and development priorities"
- Examples (with colon when helpful):
  * "Medical Consultation: Diabetes management discussion"
  * "Project Update: Q4 deliverables and timeline"
- Return ONLY the title on a single line (no quotes, JSON, or additional text)

Content:
{source_text}

Title:"""


def validate_content(content: str) -> tuple[bool, str | None]:
    """
    Universal content validation that works for any input type
    
    Args:
        content: Any text content to validate
        
    Returns:
        tuple: (is_valid, error_message)
    """
    import re
    
    content = content.strip()
    
    # Check if empty or too short
    if len(content) < 50:
        return False, "Please provide more content. I need at least a few sentences to generate a meaningful summary."
    
    # Check if it's just simple greetings or test text
    simple_patterns = [
        r'^(hi|hello|hey|greetings?)\s*[!.]*$',
        r'^(how are you|what\'s up|sup|wassup)\s*[?!.]*$',
        r'^(test|testing|test\s*\d*)\s*[!.]*$',
        r'^(ok|okay|yes|no|sure|fine)\s*[!.]*$',
        r'^(thanks|thank you|thx)\s*[!.]*$',
        r'^[.!?]+$',
    ]
    
    content_lower = content.lower()
    for pattern in simple_patterns:
        if re.match(pattern, content_lower):
            return False, "Please provide substantive content for analysis (conversation transcript, discussion notes, meeting content, etc.)."
    
    # Check for minimum word count
    word_count = len(content.split())
    if word_count < 20:
        return False, f"Content is too brief ({word_count} words). Please provide at least 20 words for meaningful analysis."
    
    # Check if content has structure
    has_structure = (
        content.count('.') >= 2 or
        content.count('?') >= 1 or
        content.count('\n') >= 2 or
        content.count(':') >= 1 or
        word_count >= 30
    )
    
    if not has_structure:
        return False, "Please provide more detailed content. The input should contain multiple sentences or substantive information."
    
    return True, None


def get_domain_hints(content: str) -> str:
    """
    Analyzes content and provides domain hints to help LLM with context detection.
    
    Args:
        content: The content to analyze
        
    Returns:
        A hint string for better context awareness
    """
    content_lower = content.lower()
    
    # Medical/Healthcare indicators
    medical_keywords = ['doctor', 'patient', 'diagnosis', 'symptoms', 'treatment', 'medication', 
                       'prescription', 'hospital', 'clinic', 'pain', 'fever', 'blood', 'test']
    
    # Travel indicators
    travel_keywords = ['flight', 'hotel', 'booking', 'trip', 'vacation', 'destination', 
                      'airport', 'passport', 'itinerary', 'tourist', 'travel', 'visit']
    
    # Business/Project indicators
    business_keywords = ['meeting', 'project', 'task', 'deadline', 'sprint', 'team', 
                        'client', 'deliverable', 'milestone', 'budget', 'revenue']
    
    # Count keyword matches
    medical_count = sum(1 for kw in medical_keywords if kw in content_lower)
    travel_count = sum(1 for kw in travel_keywords if kw in content_lower)
    business_count = sum(1 for kw in business_keywords if kw in content_lower)
    
    # Determine dominant domain
    max_count = max(medical_count, travel_count, business_count)
    
    if max_count >= 3:
        if medical_count == max_count:
            return "DOMAIN_HINT: This appears to be medical/healthcare related content."
        elif travel_count == max_count:
            return "DOMAIN_HINT: This appears to be travel/trip planning related content."
        elif business_count == max_count:
            return "DOMAIN_HINT: This appears to be business/project related content."
    
    return "DOMAIN_HINT: General content - analyze context carefully."


# ============================================================
# LLM-SPECIFIC CONFIGURATION
# ============================================================

def get_llm_specific_notes() -> dict:
    """
    Returns LLM-specific notes to ensure consistency across different models.
    """
    return {
        "gemini": "Gemini models: Ensure strict JSON output without markdown formatting.",
        "nvidia": "NVIDIA models: Use temperature=0.3 for consistent structured output.",
        "groq": "Groq models: May need explicit instruction to avoid adding commentary after JSON.",
        "llama": "LLaMA models: Emphasize JSON-only output with no preamble or explanation.",
        "general": "All models: Return pure JSON without code blocks, backticks, or extra text."
    }


def get_model_parameters() -> dict:
    """
    Recommended parameters for different LLM services to ensure consistent output
    """
    return {
        "gemini": {
            "temperature": 0.3,
            "top_p": 0.8,
            "top_k": 40,
            "max_output_tokens": 2048
        },
        "nvidia": {
            "temperature": 0.3,
            "top_p": 0.8,
            "max_tokens": 2048
        },
        "groq": {
            "temperature": 0.3,
            "top_p": 0.7,
            "max_tokens": 2048
        },
        "ollama": {
            "temperature": 0.3,
            "top_p": 0.9,
            "num_predict": 2048
        }
    }


# ============================================================
# EXAMPLE USAGE
# ============================================================

if __name__ == "__main__":
    print("Universal Summarization Prompt System Loaded (with Key Questions)")
    print("\nKey Features:")
    print("✓ Zero duplication across all sections")
    print("✓ Smart use of 'Category: Detail' format only where needed")
    print("✓ Natural, flowing language for maximum readability")
    print("✓ Bullet point arrays for easy scanning")
    print("✓ Conditional sections (omit if not applicable)")
    print("✓ User-friendly, scannable output")
    print("✓ Consistent JSON structure across all LLMs")
    print("✓ Context-aware follow-up questions (key_questions)")
    print("\nReady for: Gemini, NVIDIA, Groq, Ollama")