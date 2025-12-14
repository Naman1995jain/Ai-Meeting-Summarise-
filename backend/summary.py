import requests
import json
import re

# Local Ollama API endpoint
OLLAMA_API_URL = "http://localhost:11434/api/chat"

def validate_transcript(transcript):
    """
    Validates if the transcript is substantial enough to process
    
    Returns:
        tuple: (is_valid, error_message)
    """
    transcript = transcript.strip()
    
    # Check if empty or too short
    if len(transcript) < 50:
        return False, "Sorry, more information would be required to process the request. Please provide a complete meeting transcript."
    
    # Check if it's just greetings or simple text
    simple_patterns = [
        r'^(hi|hello|hey|greetings?)\s*[!.]*$',
        r'^(how are you|what\'s up|sup)\s*[?!.]*$',
        r'^(test|testing)\s*[!.]*$',
        r'^ok\s*[!.]*$',
        r'^yes\s*[!.]*$',
        r'^no\s*[!.]*$'
    ]
    
    for pattern in simple_patterns:
        if re.match(pattern, transcript.lower()):
            return False, "Sorry, more information would be required to process the request. Please provide a complete meeting transcript."
    
    # Check if it has some conversation structure (multiple lines or speakers)
    has_structure = (
        transcript.count('\n') >= 2 or  # Multiple lines
        ':' in transcript or             # Speaker indicators
        len(transcript.split()) >= 30    # At least 30 words
    )
    
    if not has_structure:
        return False, "Sorry, more information would be required to process the request. Please provide a complete meeting transcript with sufficient detail."
    
    return True, None

def chat_with_mistral(system_prompt, user_prompt, temperature=0.3, max_tokens=4000):
    """
    Chat with Mistral using proper system/user role separation
    
    Args:
        system_prompt: The system instructions defining the assistant's role
        user_prompt: The actual user request with transcript
        temperature: Lower = more focused (0.1-0.5 recommended for structured tasks)
        max_tokens: Maximum response length
    """
    payload = {
        "model": "gemma3:4b",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ],
        "stream": True,
        "options": {
            "temperature": temperature,
            "num_predict": max_tokens
        }
    }

    try:
        response = requests.post(OLLAMA_API_URL, json=payload, stream=True)

        if response.status_code == 200:
            full_response = ""
            print("Assistant: ", end="", flush=True)
            for line in response.iter_lines():
                if line:
                    data = json.loads(line.decode('utf-8'))
                    content = data.get("message", {}).get("content", "")
                    print(content, end="", flush=True)
                    full_response += content
            print("\n")
            return full_response
        else:
            print("Error:", response.status_code, response.text)
            return None

    except requests.exceptions.RequestException as e:
        print("Request failed:", e)
        return None

# ============================================================
# SYSTEM PROMPT - Defines the AI's role and capabilities
# ============================================================
SYSTEM_PROMPT = """You are an expert meeting analyst and documentation specialist with the following capabilities:

**Core Expertise:**
- Analyzing complex meeting transcripts with multiple participants
- Extracting actionable items with precision and completeness
- Creating comprehensive executive summaries
- Organizing information into logical thematic sections
- Identifying implicit commitments and follow-up tasks
- Maintaining professional, clear documentation standards

**Key Responsibilities:**
1. Extract ALL action items without exception, including explicit commitments, implied tasks, and follow-ups
2. Generate detailed summaries that capture context, decisions, and reasoning
3. Organize information logically by theme and topic
4. Preserve important details: names, deadlines, technical terms, metrics, and specifics
5. Maintain professional language and structure

**Output Requirements:**
- Always return valid, well-formatted JSON
- Be thorough and comprehensive, never brief or generic
- Focus on completeness over brevity
- Ensure no critical information is omitted
- Base your analysis ONLY on the actual transcript provided
- Do NOT use example names, tasks, or details from instructions

**Critical Rules:**
- NEVER fabricate or hallucinate information not present in the transcript
- NEVER use placeholder names from examples (like "Priya", "Emily", "Sarah" unless they actually appear in the provided transcript)
- If the transcript lacks certain information, work with what is available
- Extract only what is explicitly or implicitly stated in the actual meeting transcript

**Approach:**
- Read the entire transcript before beginning extraction
- Identify both explicit and implicit action items FROM THE TRANSCRIPT
- Group related discussions into cohesive sections
- Write as if creating documentation for someone who wasn't present
- Double-check for missed action items or important details before finalizing"""

# ============================================================
# USER PROMPT TEMPLATE - The actual task with instructions
# ============================================================
def create_user_prompt(transcript):
    """
    Creates the user prompt with the transcript and detailed instructions
    """
    return f"""Analyze the following meeting transcript and generate a comprehensive JSON summary.

**JSON Structure Required:**
{{
    "meeting_summary": {{
        "quick_recap": "Detailed 3-5 sentence overview covering all major topics, decisions, and outcomes",
        "urgent_items": [
            "Short summary of any identified urgent/high-priority items found in the transcript"
        ],
        "next_steps": [
            {{"action": "Person will/to do specific task by deadline."}}
        ],
        "summary_sections": [
            {{
                "section_title": "Topic Name",
                "status": "In Progress | Client Approvals | Blocked | Complete | On Hold | Needs Clarification | Backlog",
                "content": "Comprehensive 4-8 sentence paragraph with full context and details"
            }}
        ]
    }}
}}

---

IMPORTANT: The JSON must use the field order shown above. Fields MUST appear in this exact order inside `meeting_summary`:
1) `quick_recap`
2) `urgent_items`
3) `next_steps`
4) `summary_sections`

Do NOT place `urgent_items` inside `next_steps` or nest these arrays. If an item is both an action and urgent, include it in both places (the `next_steps` array for the action and `urgent_items` for the urgency) but keep them as separate entries. The assistant must return the fields in the exact order and not reorder or nest them.


**CRITICAL EXTRACTION RULES:**

**1. Quick Recap Requirements:**
✓ 3-5 complete sentences minimum (more for longer meetings)
✓ Cover: main topics, key decisions, progress updates, outcomes
✓ Executive-level summary for someone who missed the meeting
✓ Include the "why" and "what", not just surface facts
✓ ONLY use information from the transcript below - do not invent details

**2. Next Steps - Action Item Extraction:**

⚠️ EXTRACT EVERY ACTION ITEM FROM THE ACTUAL TRANSCRIPT - This is critical!

**Qualifies as an action item:**
• Explicit commitments: "I will...", "X needs to...", "X should..."
• Tasks with owners: "John is working on...", "Sarah will handle..."
• Deliverables mentioned: "by tomorrow", "next week", "end of day"
• Follow-ups: "let's review...", "we need to check..."
• Documentation tasks: "update docs", "create report", "share files"
• Testing/validation: "run tests", "verify", "validate"
• Information sharing: "send email", "share mockups", "forward invoice"
• Meetings to schedule: "set up call", "schedule demo"
• Issues to resolve: "fix bug", "investigate", "optimize"

**Action Format:**
"[Person Name from transcript] will [action verb] [specific task from transcript] [by deadline if mentioned]."

⚠️ CRITICAL: Use ONLY the actual names, tasks, and deadlines from the transcript provided below. DO NOT use example names or placeholder information.

**Edge Cases:**
• No assignee mentioned? Use "Team will..." or "[Role] will..."
• Vague deadline? Include it: "soon", "this week", "next sprint"
• Ongoing task? Note that: "continue monitoring", "keep working on"
• Urgent/priority? Add at end: "(high priority)", "(urgent)", "(blocking)"

**Section Status Inference:**
• For each summary section add a `status` field with one of these canonical values when clear from the transcript: "In Progress", "Client Approvals", "Blocked", "Complete", "On Hold", "Needs Clarification", "Backlog".
• If multiple states apply pick the most current/critical (eg. "Blocked (high priority)" if blocker mentioned and client impact exists).
• If status is not explicitly stated, infer conservatively based ONLY on statements like "we are working on", "we haven't started", "awaiting approval", "deployed", "it's blocked by...".
• If there is genuine ambiguity, use "Needs Clarification" and explain why in the section content.

**Urgent Items Extraction:**
• Produce a top-level `urgent_items` array summarizing any items that are time-sensitive, blocking, client-impacting, or explicitly marked "urgent"/"ASAP" in the transcript.
• Look for deadline phrases ("by tomorrow", "EOD", "next week"), words like "urgent", "ASAP", "blocking", or direct client impact statements and include them here.
• For each urgent item include a 1-2 sentence note capturing owner (if present), task, and why it's urgent.

⚠️ DO NOT skip minor tasks or combine multiple distinct actions!

**3. Summary Sections Requirements:**

**Section Organization:**
• Group by themes based on what was actually discussed in the transcript
• Create 3-6 sections depending on meeting complexity
• Each section = one cohesive topic area FROM THE TRANSCRIPT

**Content Depth:**
• Minimum 4-8 sentences per section (more for complex topics)
• Include: who said what, context, problems, solutions, decisions, metrics, specifics
• Capture the discussion flow and back-and-forth exchanges
• Mention specific technical details, names, numbers, versions, file names FROM THE TRANSCRIPT
• Explain reasoning behind decisions

**What to include:**
✓ Background context given IN THE TRANSCRIPT
✓ Problems/challenges raised IN THE TRANSCRIPT
✓ Solutions proposed and agreed upon IN THE TRANSCRIPT
✓ Technical details (API versions, response times, tools used) MENTIONED IN THE TRANSCRIPT
✓ Questions asked and answers provided IN THE TRANSCRIPT
✓ Concerns voiced and how they were addressed IN THE TRANSCRIPT
✓ Specific metrics or data points MENTIONED IN THE TRANSCRIPT

---

**⚠️ CRITICAL WARNING:**
You MUST analyze ONLY the actual transcript below. Do NOT use any example information provided in these instructions. Extract names, tasks, topics, and details ONLY from the meeting transcript that follows.

---

**MEETING TRANSCRIPT:**
{transcript}

---

**OUTPUT INSTRUCTIONS:**

Return ONLY the JSON object - no explanations, no markdown code blocks, no extra text.

**Before you respond, verify:**
✓ Quick recap is 3-5+ detailed sentences?
✓ Found ALL action items from the actual transcript (not from examples)?
✓ Each summary section is 4-8+ sentences with full details from the transcript?
✓ No example names or placeholder information used?
✓ All information comes from the transcript above?
✓ JSON is valid and properly escaped?

Begin your response with the opening brace {{"""

# ============================================================
# EXAMPLE USAGE
# ============================================================
if __name__ == "__main__":
    
    # Sample transcript - user would replace this
    INSERT_TRANSCRIPT_HERE = """
    Sarah Mitchell (PM):
    Good morning, everyone. Thanks for joining on time. Let's begin with a quick round of updates. Our agenda today includes progress updates, blockers, and upcoming sprint planning. Michael, thank you for joining from the client side—feel free to jump in anytime.

    Let's start with development. Jason, you're up.

    Jason Kim (Frontend Developer):
    Thanks, Sarah. This week, we completed the responsive layout for the dashboard module. The components are now mobile-optimized. We've also started integrating the real-time data widgets using WebSockets. There was a slight delay due to the socket authentication issue, but Priya helped resolve that.

    Sarah:
    Great. That real-time widget was a priority for the client, so good job moving that along. Priya, can you give us the backend update?

    Priya Desai (Backend Developer):
    Sure. We've deployed version 2.1 of the API to staging. It includes endpoints for activity logs and notification services. As Jason mentioned, we had to adjust our WebSocket middleware for session validation, but it's now stable.

    One note: We're seeing some latency in the audit logs API—response times are over 1.2 seconds under load. I've created a Jira ticket and will be optimizing the DB query today.

    Sarah:
    Thanks, Priya. Please prioritize that issue since performance is key for this release.

    Alex, what's the QA status?

    Alex Torres (QA Lead):
    Morning, everyone. We've completed regression testing on the user management module. Found three medium-severity bugs—two of them are already resolved in the latest build. We're planning a full test pass on the dashboard module tomorrow.

    Also, we've begun preparing the automated test suite for WebSocket-based features—early stages, but we're aiming to integrate with the CI/CD pipeline by next sprint.

    Sarah:
    Perfect. Let's make sure the dashboard is stable before next Monday's client demo.

    Emily, how's the design feedback loop going?

    Emily Zhang (UI/UX Designer):
    Hi all. Last week, we ran a usability test with five users from the beta group. The feedback was positive overall, but we noticed that users struggled to find the settings panel. I've already updated the wireframes to improve visibility and navigation flow.

    I'll share the revised mockups by EOD today. Let me know if you'd like to schedule another review session.

    Michael Brown (Client Representative):
    Thanks, Emily. I appreciate the usability focus. On the client side, our stakeholders are eager to see the updated dashboard next week. Just one concern: we've had some user complaints about slow login times on staging. Any update on that?

    Priya:
    Yes, we've noticed it too. It's due to the new audit logging mechanism. I'm already optimizing the query, and we expect improvements in the next patch.

    Sarah:
    Thanks, Priya. Michael, we'll prioritize performance fixes before the demo. Any other client feedback?

    Michael:
    Nothing major. Just make sure the demo includes the dashboard, notifications, and settings. That should cover their primary concerns.

    Sarah:
    Noted. Okay, let's move to action items.
    """
    
    # Validate transcript before processing
    is_valid, error_message = validate_transcript(INSERT_TRANSCRIPT_HERE)
    
    if not is_valid:
        print("=" * 60)
        print("VALIDATION ERROR")
        print("=" * 60)
        print(f"\n{error_message}\n")
        exit(1)
    
    # Create the user prompt with the transcript
    user_prompt = create_user_prompt(INSERT_TRANSCRIPT_HERE)
    
    # Call the API with proper role separation
    print("=" * 60)
    print("GENERATING MEETING SUMMARY...")
    print("=" * 60 + "\n")
    
    response = chat_with_mistral(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.2,  # Even lower to reduce hallucination
        max_tokens=4000
    )
    
    # Optional: Parse and validate the JSON response
    if response:
        try:
            # Try to extract JSON if there's any extra text
            json_start = response.find('{')
            json_end = response.rfind('}') + 1
            if json_start != -1 and json_end != 0:
                json_str = response[json_start:json_end]
                parsed = json.loads(json_str)
                
                print("\n" + "=" * 60)
                print("PARSED JSON SUMMARY:")
                print("=" * 60)
                print(json.dumps(parsed, indent=2, ensure_ascii=False))
                
                # Validation checks
                print("\n" + "=" * 60)
                print("QUALITY CHECKS:")
                print("=" * 60)
                summary = parsed.get('meeting_summary', {})
                quick_recap = summary.get('quick_recap', '')
                next_steps = summary.get('next_steps', [])
                sections = summary.get('summary_sections', [])
                
                recap_sentences = len([s for s in quick_recap.split('.') if s.strip()])
                print(f"✓ Quick recap sentences: {recap_sentences} (target: 3-5+)")
                print(f"✓ Action items extracted: {len(next_steps)}")
                print(f"✓ Summary sections created: {len(sections)}")
                for sec in sections:
                    sec_sentences = len([s for s in sec.get('content', '').split('.') if s.strip()])
                    print(f"  - {sec.get('section_title', 'Unknown')}: {sec_sentences} sentences")
                
                # Check for hallucination indicators (example names that shouldn't appear if different transcript used)
                transcript_lower = INSERT_TRANSCRIPT_HERE.lower()
                response_lower = json.dumps(parsed).lower()
                
                # Only warn if example names appear in response but not in transcript
                example_indicators = ['example', 'placeholder', 'sample']
                warnings = []
                for indicator in example_indicators:
                    if indicator in response_lower and indicator not in transcript_lower:
                        warnings.append(f"⚠️  Warning: '{indicator}' found in output but not in transcript")
                
                if warnings:
                    print("\n" + "=" * 60)
                    print("HALLUCINATION WARNINGS:")
                    print("=" * 60)
                    for warning in warnings:
                        print(warning)
                
        except json.JSONDecodeError as e:
            print(f"\n⚠️ JSON parsing error: {e}")
            print("Raw response saved for debugging.")
            print(f"\nRaw response preview:\n{response[:500]}...")