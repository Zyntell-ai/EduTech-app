// src/lib/academy.js
// ─── All Supabase + WhatsApp + Google Calendar helpers ───────────────────────
import { createClient } from '@supabase/supabase-js'

// ── Supabase client ──────────────────────────────────────────────────────────
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

// ── Counselors / Faculty ─────────────────────────────────────────────────────
export const COUNSELORS = [
  {
    name:     'Dr. Ramesh Iyer',
    role:     'JEE Advanced — Physics & Math',
    subjects: ['Physics', 'Mathematics', 'JEE Main', 'JEE Advanced'],
    days:     ['Mon','Tue','Wed','Thu','Fri','Sat'],
    color:    '#4f46e5',
  },
  {
    name:     'Dr. Kavitha Menon',
    role:     'NEET UG — Biology & Chemistry',
    subjects: ['Biology', 'Chemistry', 'NEET UG', 'AIIMS'],
    days:     ['Mon','Tue','Wed','Thu','Fri','Sat'],
    color:    '#0f766e',
  },
  {
    name:     'Siddharth Bhat',
    role:     'Foundation & Board Prep (6–12)',
    subjects: ['Maths', 'Science', 'Social', 'Class 6-10', 'Class 11-12'],
    days:     ['Mon','Tue','Wed','Thu','Fri'],
    color:    '#ea580c',
  },
  {
    name:     'Priya Agarwal',
    role:     'Language Courses',
    subjects: ['English Speaking', 'German', 'French', 'Japanese', 'IELTS', 'TOEFL'],
    days:     ['Tue','Wed','Thu','Fri','Sat'],
    color:    '#be185d',
  },
  {
    name:     'Arjun Nair',
    role:     'Coding & Digital Skills',
    subjects: ['Python', 'Web Development', 'AI/ML Basics', 'Scratch', 'Robotics'],
    days:     ['Mon','Tue','Wed','Thu','Fri'],
    color:    '#7c3aed',
  },
]

// ── Course / Program types ────────────────────────────────────────────────────
export const COURSE_TYPES = [
  { id: 'jee',        label: 'JEE Main & Advanced',         emoji: '⚗️',  grades: '11–12 / Dropper' },
  { id: 'neet',       label: 'NEET UG Preparation',         emoji: '🩺',  grades: '11–12 / Dropper' },
  { id: 'foundation', label: 'Foundation (Class 6–10)',      emoji: '📐',  grades: '6–10' },
  { id: 'board',      label: 'Board Exam Prep (Class 11–12)',emoji: '📝',  grades: '11–12' },
  { id: 'language',   label: 'Language Courses',             emoji: '🌐',  grades: 'All ages' },
  { id: 'coding',     label: 'Coding & Digital Skills',      emoji: '💻',  grades: 'Class 5 onwards' },
]

// ── Batch timings ─────────────────────────────────────────────────────────────
export const BATCH_TYPES = [
  { id: 'morning',  label: 'Morning Batch',  time: '7:00 AM – 10:00 AM',  emoji: '🌅' },
  { id: 'afternoon',label: 'Afternoon Batch',time: '12:00 PM – 3:00 PM',  emoji: '☀️' },
  { id: 'evening',  label: 'Evening Batch',  time: '5:00 PM – 8:00 PM',   emoji: '🌆' },
  { id: 'weekend',  label: 'Weekend Batch',  time: 'Sat & Sun, 9 AM – 1 PM', emoji: '📅' },
  { id: 'online',   label: 'Online / Hybrid',time: 'Flexible timing',      emoji: '💻' },
]

// ── Demo / counseling session time slots ──────────────────────────────────────
export const TIME_SLOTS = [
  '09:00 AM', '10:00 AM', '11:00 AM',
  '12:00 PM', '02:00 PM', '03:00 PM',
  '04:00 PM', '05:00 PM', '06:00 PM', '07:00 PM',
]

// ─────────────────────────────────────────────────────────────────────────────
// SESSIONS — CRUD
// ─────────────────────────────────────────────────────────────────────────────

/** Fetch all sessions (with optional filters) */
export async function getSessions({ counselor, date, status, from, to, course_type } = {}) {
  let q = supabase
    .from('sessions')
    .select('*')
    .order('date', { ascending: false })
    .order('time_slot')
  if (counselor)    q = q.eq('counselor', counselor)
  if (date)         q = q.eq('date', date)
  if (status)       q = q.eq('status', status)
  if (from)         q = q.gte('date', from)
  if (to)           q = q.lte('date', to)
  if (course_type)  q = q.eq('course_type', course_type)
  const { data, error } = await q
  if (error) throw error
  return data
}

/** Create a new session */
export async function createSession(payload) {
  const { data, error } = await supabase
    .from('sessions')
    .insert([payload])
    .select()
    .single()
  if (error) throw error
  return data
}

/** Update session status */
export async function updateSessionStatus(id, status) {
  const { error } = await supabase
    .from('sessions')
    .update({ status })
    .eq('id', id)
  if (error) throw error
}

/** Cancel session */
export async function cancelSession(id) {
  return updateSessionStatus(id, 'cancelled')
}

// ─────────────────────────────────────────────────────────────────────────────
// SLOT AVAILABILITY
// ─────────────────────────────────────────────────────────────────────────────

export async function getAvailableSlots(counselor, date) {
  const { data: booked, error } = await supabase
    .from('sessions')
    .select('time_slot')
    .eq('counselor', counselor)
    .eq('date', date)
    .neq('status', 'cancelled')
  if (error) throw error

  const bookedSlots = new Set(booked.map(s => s.time_slot))
  const gcalBusy    = await getGCalBusySlots(date)

  return TIME_SLOTS.filter(slot => {
    if (bookedSlots.has(slot)) return false
    const slotTime = parseSlotTime(date, slot)
    return !gcalBusy.some(busy =>
      slotTime >= new Date(busy.start) && slotTime < new Date(busy.end)
    )
  })
}

export async function isDayFull(counselor, date) {
  const { data: config } = await supabase
    .from('counselor_config')
    .select('max_slots')
    .eq('counselor', counselor)
    .single()

  const maxSlots = config?.max_slots ?? TIME_SLOTS.length

  const { count } = await supabase
    .from('sessions')
    .select('id', { count: 'exact', head: true })
    .eq('counselor', counselor)
    .eq('date', date)
    .neq('status', 'cancelled')

  return { isFull: count >= maxSlots, bookedCount: count, maxSlots }
}

export async function getFullDaysForMonth(year, month) {
  const from    = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDay = new Date(year, month, 0).getDate()
  const to      = `${year}-${String(month).padStart(2, '0')}-${lastDay}`

  const { data } = await supabase
    .from('sessions')
    .select('counselor, date')
    .gte('date', from)
    .lte('date', to)
    .neq('status', 'cancelled')

  const byDate = {}
  for (const s of data || []) {
    if (!byDate[s.date]) byDate[s.date] = {}
    byDate[s.date][s.counselor] = (byDate[s.date][s.counselor] || 0) + 1
  }

  const { data: configs } = await supabase.from('counselor_config').select('*')
  const maxMap = {}
  for (const c of configs || []) maxMap[c.counselor] = c.max_slots

  const fullDays = new Set()
  for (const [date, counselorCounts] of Object.entries(byDate)) {
    const allFull = COUNSELORS.every(c => {
      const count = counselorCounts[c.name] || 0
      const max   = maxMap[c.name] || TIME_SLOTS.length
      return count >= max
    })
    if (allFull) fullDays.add(date)
  }
  return fullDays
}

/** Dashboard stats */
export async function getDashboardStats() {
  const today      = new Date().toISOString().split('T')[0]
  const monthStart = today.slice(0, 8) + '01'

  const [
    { count: total },
    { count: todayCount },
    { count: monthCount },
    { count: enrolledCount },
    { data: courseData },
  ] = await Promise.all([
    supabase.from('sessions').select('id', { count: 'exact', head: true }).neq('status', 'cancelled'),
    supabase.from('sessions').select('id', { count: 'exact', head: true }).eq('date', today).neq('status', 'cancelled'),
    supabase.from('sessions').select('id', { count: 'exact', head: true }).gte('date', monthStart).neq('status', 'cancelled'),
    supabase.from('sessions').select('id', { count: 'exact', head: true }).eq('status', 'enrolled'),
    supabase.from('sessions').select('course_type').gte('date', monthStart).neq('status', 'cancelled'),
  ])

  const typeCounts = {}
  for (const s of courseData || []) {
    typeCounts[s.course_type] = (typeCounts[s.course_type] || 0) + 1
  }
  const topCourse = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—'

  return { total, today: todayCount, thisMonth: monthCount, enrolled: enrolledCount, topCourse }
}

// ─────────────────────────────────────────────────────────────────────────────
// WHATSAPP — Meta Business Cloud API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Send WhatsApp confirmation using an approved Message Template.
 *
 * ONE-TIME SETUP (once template is approved):
 * 1. Go to business.facebook.com -> WhatsApp Manager -> Message Templates
 * 2. Create template:
 *    - Category : UTILITY
 *    - Name     : session_confirmation
 *    - Language : English
 *    - Body:
 *        Hello {{1}}! Your FREE demo session at BrightPath Academy is confirmed 🎓
 *        Course: {{2}} | Counselor: {{3}}
 *        Date: {{4}} | Time: {{5}}
 *        Ref ID: {{6}} | Madhapur, Hyderabad | +91 40 5678 9012
 *        Please bring your recent report card.
 * 3. Submit -> approved in minutes for UTILITY category
 */
export async function sendWhatsAppConfirmation(session) {
  const { student_name, parent_phone, course_type, counselor, date, time_slot, id } = session

  const formattedDate = new Date(date + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  const toPhone = parent_phone.replace(/\D/g, '').replace(/^0/, '91')

  try {
    const res = await fetch(
      `https://graph.facebook.com/v19.0/${import.meta.env.VITE_WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_WHATSAPP_TOKEN}`,
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toPhone,
          type: 'template',
          template: {
            // ── TESTING ──────────────────────────────────────────────────────
            name: 'hello_world',
            language: { code: 'en_US' },

            // ── PRODUCTION: uncomment below ──────────────────────────────────
            // name: 'session_confirmation',
            // language: { code: 'en' },
            // components: [
            //   {
            //     type: 'body',
            //     parameters: [
            //       { type: 'text', text: student_name },
            //       { type: 'text', text: course_type },
            //       { type: 'text', text: counselor },
            //       { type: 'text', text: formattedDate },
            //       { type: 'text', text: time_slot },
            //       { type: 'text', text: id.slice(0, 8).toUpperCase() },
            //     ],
            //   },
            // ],
          },
        }),
      }
    )

    const data = await res.json()
    if (data.error) { console.warn('WhatsApp error:', data.error.message); return false }
    await supabase.from('sessions').update({ whatsapp_sent: true }).eq('id', id)
    console.log('WhatsApp sent:', data.messages?.[0]?.id)
    return true
  } catch (e) {
    console.warn('WhatsApp send failed:', e)
    return false
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GOOGLE CALENDAR
// ─────────────────────────────────────────────────────────────────────────────

export async function getGCalBusySlots(date) {
  const apiKey = import.meta.env.VITE_GCAL_API_KEY
  const calId  = import.meta.env.VITE_GCAL_CALENDAR_ID
  if (!apiKey || !calId) return []

  const timeMin = new Date(date + 'T09:00:00+05:30').toISOString()
  const timeMax = new Date(date + 'T20:00:00+05:30').toISOString()

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/freeBusy?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeMin, timeMax, items: [{ id: calId }] }),
      }
    )
    const data = await res.json()
    return data.calendars?.[calId]?.busy ?? []
  } catch { return [] }
}

export async function createGCalEvent(session) {
  const { student_name, counselor, date, time_slot, course_type, id } = session
  const [time, period] = time_slot.split(' ')
  const [h, m] = time.split(':')
  let hour = parseInt(h)
  if (period === 'PM' && hour !== 12) hour += 12
  if (period === 'AM' && hour === 12) hour = 0

  const startISO = `${date}T${String(hour).padStart(2, '0')}:${m}:00`
  const endISO   = `${date}T${String(hour + 1).padStart(2, '00')}:${m}:00`

  try {
    const res = await fetch('https://brightpath-backend.onrender.com/api/gcal-create-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        summary: `Demo: ${student_name} — ${course_type} w/ ${counselor}`,
        description: `Session ID: ${id}\nCounselor: ${counselor}\nStudent: ${student_name}\nCourse: ${course_type}`,
        start: { dateTime: startISO, timeZone: 'Asia/Kolkata' },
        end:   { dateTime: endISO,   timeZone: 'Asia/Kolkata' },
      }),
    })
    if (res.ok) {
      const event = await res.json()
      await supabase.from('sessions').update({ gcal_event_id: event.id }).eq('id', id)
      return event.id
    }
  } catch (e) { console.warn('GCal event creation failed:', e) }
  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────
function parseSlotTime(date, slot) {
  const [time, period] = slot.split(' ')
  const [h, m] = time.split(':')
  let hour = parseInt(h)
  if (period === 'PM' && hour !== 12) hour += 12
  if (period === 'AM' && hour === 12) hour = 0
  return new Date(`${date}T${String(hour).padStart(2, '0')}:${m}:00+05:30`)
}
