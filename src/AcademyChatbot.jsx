// src/AcademyChatbot.jsx
// ─── Education / Coaching chatbot powered by Google Gemini API ────────────────
import { useState, useEffect, useRef } from "react";
import {
  COUNSELORS,
  COURSE_TYPES,
  BATCH_TYPES,
  getAvailableSlots,
  isDayFull,
  createSession,
  sendWhatsAppConfirmation,
  createGCalEvent,
} from "./lib/academy";

// ─── Gemini system instruction ────────────────────────────────────────────────
const SYSTEM_INSTRUCTION = `You are Asha, the friendly and knowledgeable AI academic advisor at BrightPath Academy — a premier coaching and tutoring center in Madhapur, Hyderabad, India.

ACADEMY INFORMATION:
- Name: BrightPath Academy
- Address: 4th Floor, Cyber Towers, Madhapur, Hyderabad - 500081
- Phone: +91 40 5678 9012 | WhatsApp: +91 98765 11111
- Email: admissions@brightpathacademy.in
- Office Hours: Monday–Saturday 8:00 AM – 8:00 PM | Sunday 9:00 AM – 2:00 PM
- Demo sessions available 7 days a week

PROGRAMS OFFERED:
1. JEE Main & Advanced Coaching
   - Duration: 1 or 2 year programs
   - Subjects: Physics, Chemistry, Mathematics
   - Batch size: Max 25 students
   - Fee: ₹85,000–₹1,20,000/year
2. NEET UG Preparation
   - Duration: 1 or 2 year programs
   - Subjects: Physics, Chemistry, Biology
   - Batch size: Max 25 students
   - Fee: ₹80,000–₹1,10,000/year
3. Foundation Course (Class 6–10)
   - All subjects including Maths, Science, Social, English
   - Fee: ₹25,000–₹45,000/year
4. Board Exam Prep (Class 11–12)
   - AP/Telangana/CBSE/ICSE boards
   - Fee: ₹30,000–₹55,000/year
5. Language Courses
   - English Speaking & Grammar
   - German, French, Japanese
   - IELTS / TOEFL preparation
   - Fee: ₹8,000–₹20,000 per course
6. Coding & Digital Skills
   - Python, Web Dev, AI/ML basics
   - Scratch & Robotics (Class 5+)
   - Fee: ₹12,000–₹30,000 per course

BATCH TIMINGS:
- Morning Batch: 7:00 AM – 10:00 AM
- Afternoon Batch: 12:00 PM – 3:00 PM
- Evening Batch: 5:00 PM – 8:00 PM
- Weekend Batch: Sat & Sun, 9:00 AM – 1:00 PM
- Online / Hybrid: Flexible timing

OUR FACULTY / COUNSELORS:
- Dr. Ramesh Iyer — JEE Advanced (Physics & Math) — 15 years exp, IIT Bombay alumnus
- Dr. Kavitha Menon — NEET UG (Biology & Chemistry) — 12 years exp, MBBS + PhD
- Siddharth Bhat — Foundation & Board Prep (6–12) — 10 years exp
- Priya Agarwal — Language Courses — Cambridge CELTA certified, 8 years exp
- Arjun Nair — Coding & Digital Skills — Ex-Google engineer, 7 years exp

ACHIEVEMENTS:
- 500+ IIT/NIT selections in last 5 years
- 300+ NEET qualifiers
- 98% board exam pass rate
- 150+ IELTS 7.0+ band scorers
- Best Coaching Center Award, Hyderabad 2023 & 2024

DEMO SESSION (FREE):
We offer a FREE 1-hour demo session with our faculty. It includes:
- Subject aptitude assessment
- Academic counseling
- Personalized study plan overview
- Fee & scholarship discussion

SCHOLARSHIPS:
- Merit scholarship: Up to 50% fee waiver (based on performance test)
- Sibling discount: 10%
- Early bird discount: 15% (enrollment 2+ months before batch start)
- SC/ST scholarship: Up to 80% fee waiver (government scheme)

DEMO SESSION BOOKING:
When a student/parent wants to book, collect step by step:
1. Course / program interested in
2. Student's current class/grade
3. Preferred batch timing
4. Preferred counselor (or we auto-assign)
5. Preferred date (YYYY-MM-DD format)
6. Preferred time slot
7. Student's name
8. Parent's WhatsApp number with country code

RULES:
- Be warm, encouraging, and aspirational — like a caring academic mentor
- Address parents and students appropriately
- Emphasize the FREE demo session — no obligation
- Never guarantee rank or score improvements
- Use subject-relevant emojis to keep it engaging
- Always mention scholarship opportunities when discussing fees
- Format lists with bullet points using the • symbol`;

// ─── Rule-based fallback engine ───────────────────────────────────────────────
const RULES = [
  {
    match: /hour|time|open|close|timing|office|when/i,
    reply: `🕐 *BrightPath Academy Hours:*\n\n• Monday – Saturday: 8:00 AM – 8:00 PM\n• Sunday: 9:00 AM – 2:00 PM\n• Demo sessions available all 7 days!\n\nShall I help you **book a FREE demo session**? 📅`,
  },
  {
    match: /fee|cost|price|charge|pay|how much|afford|scholarship|discount/i,
    reply: `💰 *Fee Structure:*\n\n• JEE Coaching: ₹85,000–₹1,20,000/year\n• NEET Coaching: ₹80,000–₹1,10,000/year\n• Foundation (6–10): ₹25,000–₹45,000/year\n• Board Prep (11–12): ₹30,000–₹55,000/year\n• Language Courses: ₹8,000–₹20,000\n• Coding & Digital: ₹12,000–₹30,000\n\n🎓 *Scholarships Available:*\n• Merit scholarship: Up to **50% fee waiver**\n• Early bird: **15% off**\n• Sibling discount: **10%**\n• SC/ST: Up to **80% fee waiver**\n\nDiscuss scholarship eligibility in your **FREE demo session** 😊`,
  },
  {
    match: /jee|iit|engineering|physics|math/i,
    reply: `⚗️ *JEE Coaching at BrightPath:*\n\n• JEE Main + Advanced preparation\n• Subjects: Physics, Chemistry, Mathematics\n• 1-year & 2-year programs\n• Batch size: Max 25 students\n• Fee: ₹85,000–₹1,20,000/year\n\n*Faculty:* **Dr. Ramesh Iyer** — IIT Bombay alumnus, 15 years experience\n\n🏆 **500+ IIT/NIT selections** in last 5 years!\n\nBook a **FREE demo class** today 📅`,
  },
  {
    match: /neet|medical|mbbs|biology|chemistry|doctor/i,
    reply: `🩺 *NEET Coaching at BrightPath:*\n\n• NEET UG preparation (Physics, Chemistry, Biology)\n• 1-year & 2-year programs\n• Batch size: Max 25 students\n• Fee: ₹80,000–₹1,10,000/year\n\n*Faculty:* **Dr. Kavitha Menon** — MBBS + PhD, 12 years experience\n\n🏆 **300+ NEET qualifiers** in last 5 years!\n\nBook a **FREE demo class** today 📅`,
  },
  {
    match: /foundation|class 6|class 7|class 8|class 9|class 10|tuition|school/i,
    reply: `📐 *Foundation Course (Class 6–10):*\n\n• All subjects: Maths, Science, Social, English\n• AP / Telangana / CBSE / ICSE syllabus\n• Small batches for personal attention\n• Fee: ₹25,000–₹45,000/year\n\n*Faculty:* **Siddharth Bhat** — 10 years experience\n\nStrong foundation = brighter future! ✨\nBook a **FREE demo session** now 📅`,
  },
  {
    match: /board|class 11|class 12|inter|intermediate|cbse|icse|ap board/i,
    reply: `📝 *Board Exam Prep (Class 11–12):*\n\n• AP / Telangana / CBSE / ICSE boards\n• All streams: Science, Commerce, Humanities\n• Intensive revision & mock tests\n• Fee: ₹30,000–₹55,000/year\n\n🏆 **98% pass rate** across all boards!\n\nBook a **FREE demo session** today 📅`,
  },
  {
    match: /language|english|german|french|japanese|ielts|toefl|speak/i,
    reply: `🌐 *Language Courses at BrightPath:*\n\n• 🇬🇧 English Speaking & Grammar\n• 🇩🇪 German (A1 to C1)\n• 🇫🇷 French (A1 to B2)\n• 🇯🇵 Japanese (N5 to N3)\n• 📋 IELTS Preparation (target 7.0+ band)\n• 📋 TOEFL Preparation\n\n*Faculty:* **Priya Agarwal** — Cambridge CELTA certified\nFee: ₹8,000–₹20,000 per course\n\nBook a **FREE trial class** now 🎓`,
  },
  {
    match: /coding|python|web|programming|computer|digital|scratch|robot|ai|ml/i,
    reply: `💻 *Coding & Digital Skills:*\n\n• 🐍 Python (Beginner to Advanced)\n• 🌐 Web Development (HTML, CSS, JavaScript)\n• 🤖 AI/ML Basics\n• 🎮 Scratch & Game Design (Class 5+)\n• 🤖 Robotics & IoT\n\n*Faculty:* **Arjun Nair** — Ex-Google engineer\nFee: ₹12,000–₹30,000 per course\n\nBook a **FREE demo session** now! 🚀`,
  },
  {
    match: /batch|timing|morning|evening|weekend|online|hybrid|schedule/i,
    reply: `📅 *Batch Timings:*\n\n• 🌅 **Morning Batch:** 7:00 AM – 10:00 AM\n• ☀️ **Afternoon Batch:** 12:00 PM – 3:00 PM\n• 🌆 **Evening Batch:** 5:00 PM – 8:00 PM\n• 📅 **Weekend Batch:** Sat & Sun, 9:00 AM – 1:00 PM\n• 💻 **Online / Hybrid:** Flexible timing\n\nAll batches available for JEE, NEET & Foundation courses!\nShall I **book a demo session** for you? 😊`,
  },
  {
    match: /result|achievement|success|rank|topper|selection|past|record/i,
    reply: `🏆 *Our Achievements:*\n\n• 500+ IIT / NIT selections (last 5 years)\n• 300+ NEET qualifiers\n• 98% Board exam pass rate\n• 150+ IELTS 7.0+ band scorers\n• 🥇 Best Coaching Center Award, Hyderabad 2023 & 2024\n\nJoin the BrightPath success story! 🌟\nBook a **FREE demo session** to see the difference 📅`,
  },
  {
    match: /faculty|teacher|expert|dr\.|professor|who.*teach/i,
    reply: `👨‍🏫 *Our Expert Faculty:*\n\n• **Dr. Ramesh Iyer** — JEE Advanced (IIT Bombay, 15 yrs exp)\n• **Dr. Kavitha Menon** — NEET UG (MBBS+PhD, 12 yrs exp)\n• **Siddharth Bhat** — Foundation & Board (10 yrs exp)\n• **Priya Agarwal** — Languages (Cambridge CELTA, 8 yrs exp)\n• **Arjun Nair** — Coding & Digital (Ex-Google, 7 yrs exp)\n\nMeet them in your **FREE demo session**! 🎓`,
  },
  {
    match: /book|demo|trial|session|free class|counsell|appoint|visit|enrol|admission/i,
    reply: null,
    action: "start_booking",
  },
  {
    match: /address|location|where|find|direction|map|transport|bus|metro/i,
    reply: `📍 *BrightPath Academy:*\n\n4th Floor, Cyber Towers\nMadhapur, Hyderabad – 500081\n\n📞 +91 40 5678 9012\n📱 WhatsApp: +91 98765 11111\n📧 admissions@brightpathacademy.in\n\n🚇 Near: Hitech City Metro Station (5 min walk)\n🚌 TSRTC buses: Routes 5K, 216`,
  },
  {
    match: /hi|hello|hey|good morning|good afternoon|good evening|namaste/i,
    reply: `Namaste! Welcome to **BrightPath Academy** 🎓\n\nI'm **Asha**, your AI academic advisor. Let me help you chart the brightest path forward!\n\n• ⚗️ JEE Main & Advanced\n• 🩺 NEET UG Preparation\n• 📐 Foundation (Class 6–10)\n• 📝 Board Exam Prep\n• 🌐 Language Courses\n• 💻 Coding & Digital Skills\n\n📌 First demo session is always **FREE**!\nHow can I help you today?`,
  },
  {
    match: /thank|thanks|great|awesome|perfect|wonderful|helpful/i,
    reply: `You're most welcome! 😊 At BrightPath, your success is our success.\n\nIs there anything else I can help with? We're here 6 days a week 🌟`,
  },
  {
    match: /cancel|reschedule|change.*session|modify/i,
    reply: `To cancel or reschedule your demo session:\n\n📞 **+91 40 5678 9012**\n📱 **WhatsApp: +91 98765 11111**\n\nPlease have your Ref ID ready. We'll be happy to rebook at a time that suits you! 🙏`,
  },
];

function getRuleResponse(text) {
  for (const rule of RULES) {
    if (rule.match.test(text)) return rule;
  }
  return null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const getTime = () =>
  new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

const parseMarkdown = (text) =>
  text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/^• /gm, '<span style="color:#4f46e5;margin-right:3px">•</span>')
    .replace(/^(\d+)\. /gm, '<strong style="color:#4f46e5">$1.</strong> ')
    .replace(/\n/g, "<br/>");

const QUICK_REPLIES = [
  { label: "🎓 Free Demo",   text: "I want to book a free demo session" },
  { label: "⚗️ JEE",         text: "Tell me about JEE coaching" },
  { label: "🩺 NEET",        text: "Tell me about NEET preparation" },
  { label: "📐 Foundation",  text: "Foundation course for class 6-10" },
  { label: "🌐 Languages",   text: "Tell me about language courses" },
  { label: "💰 Fees",        text: "What are the fees and scholarships?" },
];

// ─── Sub-components ───────────────────────────────────────────────────────────
function TypingDots() {
  return (
    <div style={{ display: "flex", gap: 10 }}>
      <div className="chat-avatar bot-avatar">🎓</div>
      <div style={{
        padding: "14px 18px", borderRadius: 18, borderBottomLeftRadius: 4,
        display: "flex", gap: 5, alignItems: "center",
        background: "#fff", boxShadow: "0 2px 12px rgba(0,0,0,.06)",
      }}>
        {[0, 0.2, 0.4].map((d, i) => (
          <span key={i} style={{
            width: 7, height: 7, borderRadius: "50%",
            background: "#6366f1", display: "block",
            animation: `chatBounce 1.2s ${d}s infinite ease-in-out`,
          }} />
        ))}
      </div>
    </div>
  );
}

function BookingCard({ data }) {
  return (
    <div style={{
      background: "linear-gradient(135deg,#eef2ff,#e0e7ff)",
      border: "1.5px solid rgba(79,70,229,.25)",
      borderRadius: 16, padding: "16px 18px",
      fontSize: 13.5, lineHeight: 1.8, marginTop: 8, color: "#1e1b4b",
    }}>
      <div style={{ fontWeight: 700, color: "#4f46e5", marginBottom: 12, fontSize: 15 }}>
        ✅ Demo Session Booked!
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        <div>📋 <strong>Ref ID:</strong> {data.id}</div>
        <div>🎓 <strong>Student:</strong> {data.student_name}</div>
        <div>📚 <strong>Course:</strong> {data.course_type}</div>
        {data.current_class && <div>🏫 <strong>Class:</strong> {data.current_class}</div>}
        {data.batch_preference && <div>⏰ <strong>Batch Pref:</strong> {data.batch_preference}</div>}
        <div>👨‍🏫 <strong>Counselor:</strong> {data.counselor}</div>
        <div>📅 <strong>Date:</strong> {new Date(data.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
        <div>🕐 <strong>Time:</strong> {data.time_slot}</div>
      </div>
      <div style={{
        marginTop: 12, padding: "8px 12px",
        background: "rgba(79,70,229,.09)", borderRadius: 10,
        fontSize: 12.5, color: "#4f46e5",
      }}>
        📲 Confirmation sent to {data.parent_phone} · Session is FREE, bring your latest report card!
      </div>
    </div>
  );
}

function CourseTypePicker({ onSelect }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, width: "100%" }}>
      {COURSE_TYPES.map((ct) => (
        <button key={ct.id} onClick={() => onSelect(ct.label)}
          className="course-pick-btn"
          style={{
            textAlign: "left", padding: "10px 14px", borderRadius: 12,
            border: "1.5px solid #c7d2fe", background: "#fff",
            cursor: "pointer", display: "flex", alignItems: "center",
            gap: 10, fontFamily: "'DM Sans',sans-serif", width: "100%",
            transition: "all .18s",
          }}
        >
          <span style={{ fontSize: 20, flexShrink: 0 }}>{ct.emoji}</span>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, color: "#1e1b4b" }}>{ct.label}</div>
            <div style={{ fontSize: 11.5, color: "#6366f1" }}>For {ct.grades}</div>
          </div>
        </button>
      ))}
    </div>
  );
}

function BatchPicker({ onSelect }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, width: "100%" }}>
      {BATCH_TYPES.map((b) => (
        <button key={b.id} onClick={() => onSelect(b.label)}
          className="batch-pick-btn"
          style={{
            textAlign: "left", padding: "10px 14px", borderRadius: 12,
            border: "1.5px solid #c7d2fe", background: "#fff",
            cursor: "pointer", display: "flex", alignItems: "center",
            gap: 10, fontFamily: "'DM Sans',sans-serif", width: "100%",
            transition: "all .18s",
          }}
        >
          <span style={{ fontSize: 18, flexShrink: 0 }}>{b.emoji}</span>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, color: "#1e1b4b" }}>{b.label}</div>
            <div style={{ fontSize: 11.5, color: "#6366f1" }}>{b.time}</div>
          </div>
        </button>
      ))}
    </div>
  );
}

function CounselorPicker({ onSelect }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, width: "100%" }}>
      <button onClick={() => onSelect("Any available counselor")}
        className="counselor-pick-btn"
        style={{
          textAlign: "left", padding: "10px 14px", borderRadius: 12,
          border: "1.5px solid #c7d2fe", background: "#eef2ff",
          cursor: "pointer", display: "flex", alignItems: "center",
          gap: 10, fontFamily: "'DM Sans',sans-serif", width: "100%",
          transition: "all .18s",
        }}
      >
        <span style={{ fontSize: 18 }}>⭐</span>
        <div>
          <div style={{ fontWeight: 600, fontSize: 13, color: "#4f46e5" }}>Best Available Counselor</div>
          <div style={{ fontSize: 11.5, color: "#6366f1" }}>Auto-assigned based on your course</div>
        </div>
      </button>
      {COUNSELORS.map((c) => (
        <button key={c.name} onClick={() => onSelect(c.name)}
          className="counselor-pick-btn"
          style={{
            textAlign: "left", padding: "10px 14px", borderRadius: 12,
            border: "1.5px solid #c7d2fe", background: "#fff",
            cursor: "pointer", display: "flex", alignItems: "center",
            gap: 10, fontFamily: "'DM Sans',sans-serif", width: "100%",
            transition: "all .18s",
          }}
        >
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: c.color, display: "inline-block", flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, color: "#1e1b4b" }}>{c.name}</div>
            <div style={{ fontSize: 11.5, color: "#64748b" }}>{c.role}</div>
          </div>
        </button>
      ))}
    </div>
  );
}

function SlotPicker({ slots, onSelect }) {
  const morning   = slots.filter(s => s.includes("AM"));
  const afternoon = slots.filter(s => s.includes("PM"));

  const renderGroup = (list, label) =>
    list.length > 0 && (
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#6366f1", marginBottom: 4, textTransform: "uppercase", letterSpacing: ".5px" }}>{label}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {list.map((slot) => (
            <button key={slot} onClick={() => onSelect(slot)}
              className="slot-btn"
              style={{
                padding: "7px 13px", borderRadius: 10,
                border: "1.5px solid #c7d2fe", background: "#fff",
                color: "#4f46e5", fontWeight: 600, fontSize: 12.5,
                cursor: "pointer", transition: "all .18s",
                fontFamily: "'DM Sans',sans-serif",
              }}
            >
              🕐 {slot}
            </button>
          ))}
        </div>
      </div>
    );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
      {renderGroup(morning,   "🌅 Morning")}
      {renderGroup(afternoon, "☀️ Afternoon / Evening")}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AcademyChatbot() {
  const [messages,      setMessages]      = useState([]);
  const [geminiHistory, setGeminiHistory] = useState([]);
  const [input,         setInput]         = useState("");
  const [loading,       setLoading]       = useState(false);
  const [bookingCard,   setBookingCard]   = useState(null);
  const [bookingFlow,   setBookingFlow]   = useState(null);
  const [availSlots,    setAvailSlots]    = useState([]);
  const bottomRef   = useRef(null);
  const textareaRef = useRef(null);

  const hasGeminiKey = !!(import.meta.env.VITE_GEMINI_API_KEY);

  useEffect(() => {
    setMessages([{
      role: "assistant",
      content: `Namaste! I'm **Asha**, your AI academic advisor at **BrightPath Academy** 🎓\n\nHelping students shine in Hyderabad since 2015!\n\n• ⚗️ JEE Main & Advanced\n• 🩺 NEET UG Preparation\n• 📐 Foundation (Class 6–10)\n• 📝 Board Exam Prep\n• 🌐 Language Courses\n• 💻 Coding & Digital Skills\n\n📌 First demo session is always **FREE** — no obligation!\nHow can I help you today?`,
      time: getTime(),
    }]);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, bookingCard]);

  const addBotMessage = (content, extra = {}) => {
    setMessages((prev) => [...prev, { role: "assistant", content, time: getTime(), ...extra }]);
  };

  // ─── Booking flow ──────────────────────────────────────────────────────────
  const handleBookingStep = async (userText) => {
    const flow = bookingFlow;

    if (flow.step === "course_type") {
      const match = COURSE_TYPES.find(ct =>
        ct.label.toLowerCase().includes(userText.toLowerCase()) ||
        ct.id.toLowerCase().includes(userText.toLowerCase()) ||
        userText.toLowerCase().includes(ct.id)
      ) || (userText.trim().length > 2 ? { label: userText.trim() } : null);

      if (!match) {
        addBotMessage("Please select the course you're interested in 👇", { widget: "course_type_picker" });
        return;
      }
      setBookingFlow({ step: "current_class", data: { ...flow.data, course_type: match.label } });
      addBotMessage(`✅ **${match.label}** — great choice!\n\nWhat is the student's current class / grade?\n\nExample: **Class 10**, **Class 12**, **Dropper (12th pass)**, **Working professional** etc. 🏫`);
      return;
    }

    if (flow.step === "current_class") {
      if (userText.trim().length < 1) { addBotMessage("Please enter the student's current class 🏫"); return; }
      setBookingFlow({ step: "batch", data: { ...flow.data, current_class: userText.trim() } });
      addBotMessage(`🏫 **${userText.trim()}** noted!\n\nWhat batch timing works best? 👇`, { widget: "batch_picker" });
      return;
    }

    if (flow.step === "batch") {
      const match = BATCH_TYPES.find(b =>
        b.label.toLowerCase().includes(userText.toLowerCase()) ||
        b.id.toLowerCase().includes(userText.toLowerCase()) ||
        userText.toLowerCase().includes(b.id)
      ) || (userText.trim().length > 2 ? { label: userText.trim() } : null);

      if (!match) {
        addBotMessage("Please choose a preferred batch timing 👇", { widget: "batch_picker" });
        return;
      }
      setBookingFlow({ step: "counselor", data: { ...flow.data, batch_preference: match.label } });
      addBotMessage(`⏰ **${match.label}** — perfect!\n\nWould you like a specific counselor for your demo, or should we assign the best match? 👇`, { widget: "counselor_picker" });
      return;
    }

    if (flow.step === "counselor") {
      let counselorName;
      if (/any|auto|assign|best|available/i.test(userText)) {
        const ct = flow.data.course_type?.toLowerCase() || "";
        if (ct.includes("jee") || ct.includes("iit")) counselorName = "Dr. Ramesh Iyer";
        else if (ct.includes("neet") || ct.includes("medical")) counselorName = "Dr. Kavitha Menon";
        else if (ct.includes("language") || ct.includes("english") || ct.includes("ielts")) counselorName = "Priya Agarwal";
        else if (ct.includes("coding") || ct.includes("digital")) counselorName = "Arjun Nair";
        else counselorName = "Siddharth Bhat";
      } else {
        const match = COUNSELORS.find(c =>
          c.name.toLowerCase().includes(userText.toLowerCase()) ||
          c.role.toLowerCase().includes(userText.toLowerCase()) ||
          c.subjects.some(s => s.toLowerCase().includes(userText.toLowerCase()))
        );
        if (!match) {
          addBotMessage("Please choose a counselor from the list below 👇", { widget: "counselor_picker" });
          return;
        }
        counselorName = match.name;
      }
      const counselor = COUNSELORS.find(c => c.name === counselorName);
      setBookingFlow({ step: "date", data: { ...flow.data, counselor: counselorName } });
      addBotMessage(`👨‍🏫 **${counselorName}** (${counselor?.role}) will take your demo!\n\nWhat date would you prefer? 📅\nFormat: **YYYY-MM-DD** (e.g., 2025-07-10)`);
      return;
    }

    if (flow.step === "date") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(userText.trim())) {
        addBotMessage("Please use the format **YYYY-MM-DD**\nExample: **2025-07-10** 📅");
        return;
      }
      setLoading(true);
      try {
        const { isFull } = await isDayFull(flow.data.counselor, userText.trim());
        if (isFull) {
          addBotMessage(`❌ **${flow.data.counselor}** is fully booked on **${userText.trim()}**.\n\nPlease try another date 📅`);
          setLoading(false);
          return;
        }
        const slots = await getAvailableSlots(flow.data.counselor, userText.trim());
        if (!slots.length) {
          addBotMessage(`😔 No demo slots on **${userText.trim()}**. Please try another date.`);
          setLoading(false);
          return;
        }
        setAvailSlots(slots);
        setBookingFlow({ step: "slot", data: { ...flow.data, date: userText.trim() } });
        addBotMessage(`✅ **${slots.length} slot${slots.length !== 1 ? "s" : ""} available!** Choose your preferred time 👇`, { widget: "slot_picker", slots });
      } catch {
        addBotMessage("Couldn't check availability. Please call **+91 40 5678 9012** 📞");
        setBookingFlow(null);
      }
      setLoading(false);
      return;
    }

    if (flow.step === "slot") {
      const slotMatch = availSlots.find(s => s.toLowerCase() === userText.toLowerCase().trim());
      if (!slotMatch) {
        addBotMessage("Please pick a time from the options above 👆", { widget: "slot_picker", slots: availSlots });
        return;
      }
      setBookingFlow({ step: "name", data: { ...flow.data, time_slot: slotMatch } });
      addBotMessage(`🕐 **${slotMatch}** selected!\n\nWhat is the **student's full name**? 👤`);
      return;
    }

    if (flow.step === "name") {
      if (userText.trim().length < 2) { addBotMessage("Please enter the student's full name 👤"); return; }
      setBookingFlow({ step: "phone", data: { ...flow.data, student_name: userText.trim() } });
      addBotMessage(`Thanks, **${userText.trim()}**! 😊\n\nPlease share the **parent's WhatsApp number** with country code:\n📱 Example: **919876543210**`);
      return;
    }

    if (flow.step === "phone") {
      const phone = userText.replace(/\s/g, "");
      if (phone.length < 10) { addBotMessage("Please enter a valid phone number.\nExample: **919876543210** 📱"); return; }
      const { data } = flow;
      setBookingFlow({ step: "confirm", data: { ...data, parent_phone: phone } });
      addBotMessage(
        `Please confirm the demo session:\n\n` +
        `🎓 **Student:** ${data.student_name}\n` +
        `📚 **Course:** ${data.course_type}\n` +
        `🏫 **Current Class:** ${data.current_class}\n` +
        `⏰ **Batch Preference:** ${data.batch_preference}\n` +
        `👨‍🏫 **Counselor:** ${data.counselor}\n` +
        `📅 **Date:** ${new Date(data.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}\n` +
        `🕐 **Time:** ${data.time_slot}\n` +
        `📱 **WhatsApp:** ${phone}\n\n` +
        `💡 This is a **FREE** 1-hour demo session.\n\nType **YES** to confirm or **NO** to cancel.`
      );
      return;
    }

    if (flow.step === "confirm") {
      if (/yes|confirm|ok|sure|book|proceed/i.test(userText.trim())) {
        setLoading(true);
        try {
          const session = await createSession({ ...flow.data, status: "scheduled" });
          sendWhatsAppConfirmation(session).catch(console.warn);
          createGCalEvent(session).catch(console.warn);
          setBookingCard({ ...flow.data, id: session.id.slice(0, 8).toUpperCase() });
          addBotMessage(`Your FREE demo session is confirmed! 🎉\n\nA WhatsApp confirmation has been sent to **${flow.data.parent_phone}**.\n\n📌 **Please bring:** Recent report card, any previous test papers.\n\nWe look forward to welcoming **${flow.data.student_name}** to BrightPath! 🌟`);
        } catch {
          addBotMessage("Booking failed. Please call **+91 40 5678 9012** 📞");
        }
        setBookingFlow(null);
        setLoading(false);
      } else {
        setBookingFlow(null);
        addBotMessage("Session cancelled. Feel free to book anytime — the demo will always be free! 😊");
      }
    }
  };

  // ─── Main send ─────────────────────────────────────────────────────────────
  const send = async (text) => {
    const msg = text.trim();
    if (!msg || loading) return;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setBookingCard(null);
    setMessages((prev) => [...prev, { role: "user", content: msg, time: getTime() }]);

    if (bookingFlow) { await handleBookingStep(msg); return; }

    setLoading(true);

    if (hasGeminiKey) {
      const newHistory = [...geminiHistory, { role: "user", parts: [{ text: msg }] }];
      const ok = await callGemini(newHistory, msg);
      if (ok) return;
    }

    await new Promise((r) => setTimeout(r, 600));
    const rule = getRuleResponse(msg);
    if (rule?.action === "start_booking") {
      setBookingFlow({ step: "course_type", data: {} });
      addBotMessage("Let's book your **FREE demo session**! 🎓\n\nWhich course are you interested in? 👇", { widget: "course_type_picker" });
    } else if (rule) {
      addBotMessage(rule.reply);
    } else {
      addBotMessage(`I can help with:\n\n• 🎓 Book a FREE demo session\n• 💰 Fees & scholarships\n• 📚 Course details\n• 👨‍🏫 Meet our faculty\n• 📍 Location & timings\n\nOr call us: **+91 40 5678 9012** 😊`);
    }
    setLoading(false);
  };

  const callGemini = async (history, originalMsg) => {
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
          contents: history,
          generationConfig: { maxOutputTokens: 512, temperature: 0.7 },
        }),
      });

      const data = await res.json();
      if (data.error) {
        console.warn("Gemini error:", data.error.message);
        setLoading(false);
        const rule = getRuleResponse(originalMsg);
        if (rule?.action === "start_booking") {
          setBookingFlow({ step: "course_type", data: {} });
          addBotMessage("Let's book your FREE demo session! 🎓\n\nWhich course are you interested in? 👇", { widget: "course_type_picker" });
        } else if (rule) {
          addBotMessage(rule.reply);
        } else {
          addBotMessage("I can help with demo bookings, course info, fees & scholarships. What would you like to know? 😊");
        }
        return true;
      }

      const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "I didn't catch that. Could you please rephrase? 😊";
      setGeminiHistory([...history, { role: "model", parts: [{ text: reply }] }]);

      if (/book.*demo|free.*session|schedule.*class/i.test(reply) && !bookingFlow) {
        setBookingFlow({ step: "course_type", data: {} });
        addBotMessage(reply + "\n\nWhich course are you interested in? 👇", { widget: "course_type_picker" });
      } else {
        addBotMessage(reply);
      }

      setLoading(false);
      return true;
    } catch (err) {
      console.error("Gemini call failed:", err);
      setLoading(false);
      return false;
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); }
  };
  const autoResize = (e) => {
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 80) + "px";
  };

  const canSend = input.trim() && !loading;

  return (
    <>
      <style>{`
        .chatbot-page {
          flex: 1; display: flex; align-items: flex-start; justify-content: center;
          padding: 20px 16px 24px;
          background: linear-gradient(160deg,#eef2ff 0%,#e0e7ff 50%,#ede9fe 100%);
          min-height: calc(100dvh - 56px);
        }
        @media (max-width: 600px) { .chatbot-page { padding:0; align-items:stretch; background:#f5f3ff; } }

        .chatbot-container {
          width:100%; max-width:480px; height:760px;
          max-height:calc(100dvh - 56px - 40px);
          border-radius:28px; background:#fff;
          box-shadow:0 8px 48px rgba(79,70,229,.14), 0 2px 0 #c7d2fe;
          display:flex; flex-direction:column; overflow:hidden;
          animation:chatRise .55s cubic-bezier(.22,1,.36,1) both;
          font-family:'DM Sans',sans-serif;
          border:1px solid rgba(79,70,229,.1);
        }
        @media (max-width: 600px) {
          .chatbot-container {
            max-width:100%; height:calc(100dvh - 56px);
            max-height:none; border-radius:0; box-shadow:none; border:none; animation:none;
          }
        }

        .chat-msgs {
          flex:1; overflow-y:auto; padding:20px 16px 12px;
          display:flex; flex-direction:column; gap:14px;
          background:#f5f3ff; scroll-behavior:smooth;
        }
        @media (max-width: 600px) { .chat-msgs { padding:16px 12px 10px; } }

        .chat-avatar { width:32px; height:32px; border-radius:10px; flex-shrink:0; margin-top:2px; display:flex; align-items:center; justify-content:center; font-size:15px; }
        .user-avatar { background:#4f46e5; }
        .bot-avatar  { background:#c7d2fe; }

        .chat-bubble { padding:11px 14px; border-radius:18px; font-size:14px; line-height:1.6; max-width:80%; word-break:break-word; }
        .user-bubble { background:#4f46e5; color:#fff; border-bottom-right-radius:4px; box-shadow:0 2px 12px rgba(79,70,229,.2); }
        .bot-bubble  { background:#fff; color:#1e1b4b; border-bottom-left-radius:4px; box-shadow:0 2px 12px rgba(0,0,0,.06); }

        .msg-row { display:flex; gap:8px; animation:chatFadeUp .3s ease both; }
        .msg-row.user { flex-direction:row-reverse; }
        .msg-col { display:flex; flex-direction:column; max-width:84%; }
        .msg-col.user { align-items:flex-end; }
        .msg-col.bot  { align-items:flex-start; }
        .msg-time { font-size:10.5px; margin-top:4px; padding:0 4px; }
        .user .msg-time { color:rgba(0,0,0,.3); }
        .bot .msg-time  { color:#6366f1; }

        .qr-bar {
          display:flex; gap:6px; padding:6px 14px 8px; background:#f5f3ff;
          overflow-x:auto; flex-shrink:0; scrollbar-width:none; -webkit-overflow-scrolling:touch;
        }
        .qr-bar::-webkit-scrollbar { display:none; }
        .qr-btn {
          border:1.5px solid #c7d2fe; background:#fff; color:#4f46e5;
          font-family:'DM Sans',sans-serif; font-size:12.5px; font-weight:500;
          padding:7px 13px; border-radius:20px; cursor:pointer;
          transition:all .18s; white-space:nowrap; flex-shrink:0;
        }
        .qr-btn:hover:not(:disabled) { background:#4f46e5; color:#fff; border-color:#4f46e5; transform:translateY(-1px); }
        .qr-btn:disabled { opacity:.55; cursor:not-allowed; }

        .chat-input-area {
          padding:12px 14px; padding-bottom:calc(12px + env(safe-area-inset-bottom,0px));
          background:#fff; border-top:1px solid #c7d2fe;
          display:flex; gap:8px; align-items:flex-end; flex-shrink:0;
        }
        .chat-input-wrap {
          flex:1; background:#f5f3ff; border:1.5px solid #c7d2fe;
          border-radius:18px; padding:9px 14px;
          display:flex; align-items:center; transition:border-color .18s;
        }
        .chat-input-wrap:focus-within { border-color:#4f46e5; background:#fff; }
        .chat-textarea {
          flex:1; border:none; background:transparent;
          font-family:'DM Sans',sans-serif; font-size:14px; color:#1e1b4b;
          resize:none; outline:none; max-height:80px; line-height:1.45;
        }
        .chat-textarea::placeholder { color:#a5b4fc; }

        .send-btn { width:44px; height:44px; border-radius:14px; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; flex-shrink:0; transition:all .2s; outline:none; }
        .send-btn:hover:not(:disabled) { transform:scale(1.06); }
        .send-btn:disabled { cursor:not-allowed; }

        .course-pick-btn:hover, .batch-pick-btn:hover, .counselor-pick-btn:hover {
          background:#eef2ff !important; border-color:#4f46e5 !important;
        }
        .slot-btn:hover { background:#4f46e5 !important; color:#fff !important; }

        @keyframes chatRise   { from{opacity:0;transform:translateY(24px) scale(.98)} to{opacity:1;transform:translateY(0) scale(1)} }
        @keyframes chatFadeUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes chatBounce { 0%,80%,100%{transform:translateY(0);opacity:.5} 40%{transform:translateY(-6px);opacity:1} }
        @keyframes chatPulse  { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.6;transform:scale(.8)} }
      `}</style>

      <div className="chatbot-page">
        <div className="chatbot-container">

          {/* ── HEADER ── */}
          <div style={{
            background: "linear-gradient(135deg,#4f46e5,#6366f1)",
            padding: "20px 22px 18px",
            display: "flex", alignItems: "center", gap: 14,
            flexShrink: 0, position: "relative", overflow: "hidden",
          }}>
            <div style={{ position:"absolute", width:180, height:180, borderRadius:"50%", background:"rgba(255,255,255,.06)", top:-60, right:-40, pointerEvents:"none" }} />
            <div style={{ position:"absolute", width:100, height:100, borderRadius:"50%", background:"rgba(255,255,255,.04)", bottom:-50, left:60, pointerEvents:"none" }} />

            <div style={{
              width:50, height:50, borderRadius:16,
              background:"rgba(255,255,255,.18)",
              display:"flex", alignItems:"center", justifyContent:"center",
              fontSize:24, flexShrink:0,
              border:"1.5px solid rgba(255,255,255,.3)",
              boxShadow:"0 4px 12px rgba(0,0,0,.12)",
            }}>🎓</div>

            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontFamily:"'DM Serif Display',serif", color:"#fff", fontSize:17, letterSpacing:"-.2px" }}>
                BrightPath Academy
              </div>
              <div style={{ color:"rgba(255,255,255,.72)", fontSize:12, marginTop:2 }}>
                Madhapur, Hyderabad
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:6 }}>
                <span style={{ width:7, height:7, borderRadius:"50%", background:"#7fffd4", boxShadow:"0 0 6px #7fffd4", animation:"chatPulse 2s infinite", display:"inline-block" }} />
                <span style={{ color:"rgba(255,255,255,.82)", fontSize:11.5, fontWeight:500 }}>
                  Asha — AI Academic Advisor {hasGeminiKey ? "✨" : "(Demo)"}
                </span>
              </div>
            </div>

            <div style={{
              background:"rgba(255,255,255,.18)", border:"1px solid rgba(255,255,255,.28)",
              color:"#fff", fontSize:11, fontWeight:700,
              padding:"4px 10px", borderRadius:20, flexShrink:0, letterSpacing:".5px",
            }}>FREE Demo</div>
          </div>

          {/* ── MESSAGES ── */}
          <div className="chat-msgs">
            {messages.map((msg, i) => (
              <div key={i} className={`msg-row ${msg.role === "user" ? "user" : "bot"}`}>
                <div className={`chat-avatar ${msg.role === "user" ? "user-avatar" : "bot-avatar"}`}>
                  {msg.role === "user" ? "👤" : "🎓"}
                </div>
                <div className={`msg-col ${msg.role === "user" ? "user" : "bot"}`}>
                  <div
                    className={`chat-bubble ${msg.role === "user" ? "user-bubble" : "bot-bubble"}`}
                    dangerouslySetInnerHTML={{
                      __html: msg.role === "user"
                        ? msg.content.replace(/</g, "&lt;")
                        : parseMarkdown(msg.content),
                    }}
                  />
                  {msg.widget === "course_type_picker" && <CourseTypePicker onSelect={(ct) => send(ct)} />}
                  {msg.widget === "batch_picker"       && <BatchPicker onSelect={(b) => send(b)} />}
                  {msg.widget === "counselor_picker"   && <CounselorPicker onSelect={(name) => send(name)} />}
                  {msg.widget === "slot_picker"        && <SlotPicker slots={msg.slots?.length ? msg.slots : availSlots} onSelect={(s) => send(s)} />}
                  <div className="msg-time">
                    {msg.role === "user" ? msg.time : `Asha · ${msg.time}`}
                  </div>
                  {bookingCard && i === messages.length - 1 && msg.role === "assistant" && (
                    <BookingCard data={bookingCard} />
                  )}
                </div>
              </div>
            ))}
            {loading && <TypingDots />}
            <div ref={bottomRef} />
          </div>

          {/* ── QUICK REPLIES ── */}
          {!bookingFlow && (
            <div className="qr-bar">
              {QUICK_REPLIES.map((qr) => (
                <button key={qr.text} className="qr-btn" onClick={() => send(qr.text)} disabled={loading}>
                  {qr.label}
                </button>
              ))}
            </div>
          )}

          {/* ── INPUT ── */}
          <div className="chat-input-area">
            <div className="chat-input-wrap">
              <textarea
                ref={textareaRef}
                className="chat-textarea"
                value={input}
                onChange={(e) => { setInput(e.target.value); autoResize(e); }}
                onKeyDown={handleKey}
                placeholder={bookingFlow ? "Type your answer…" : "Ask about courses or admissions…"}
                rows={1}
              />
            </div>
            <button
              className="send-btn"
              onClick={() => send(input)}
              disabled={!canSend}
              style={{ background: canSend ? "#4f46e5" : "#c7d2fe" }}
            >
              <svg viewBox="0 0 24 24" width={18} height={18} fill="white">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </div>

        </div>
      </div>
    </>
  );
}
