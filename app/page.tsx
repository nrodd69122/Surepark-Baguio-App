"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import dynamic from "next/dynamic"
import {
  Car, LogOut, MapPin, Clock, CreditCard, QrCode, CheckCircle2,
  XCircle, RefreshCw, AlertCircle, ChevronDown, ChevronUp,
  Info, Search, CalendarCheck, Wallet, ScanLine, Radio, Zap
} from "lucide-react"

// Import your Firebase configuration
import { db } from "../firebaseConfig"
import { ref, onValue, update, set } from "firebase/database"

const ParkingMap = dynamic(() => import("@/components/ParkingMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[440px] rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-400 text-sm">Loading map...</p>
      </div>
    </div>
  ),
})

interface ParkingSlot {
  id: number
  name: string
  location: string
  price: number
  status: "available" | "reserved" | "occupied"
  reservedBy?: string
  reservedAt?: number
  paid?: boolean
  activeQrToken?: string
  checkedIn?: boolean
  bollardUp?: boolean
}

const LOCATIONS = ["Session Road", "Harrison Road", "SM Baguio", "Cedar Peak", "Mabini"]

const DEFAULT_SLOTS: Record<string, ParkingSlot> = {
  "1": { id: 1, name: "Slot 1", location: "Session Road", price: 50, status: "available" },
  "2": { id: 2, name: "Slot 2", location: "Harrison Road", price: 45, status: "available" },
  "3": { id: 3, name: "Slot 3", location: "SM Baguio", price: 60, status: "available" },
  "4": { id: 4, name: "Slot 4", location: "Cedar Peak", price: 40, status: "available" },
  "5": { id: 5, name: "Slot 5", location: "Mabini", price: 55, status: "available" },
}

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [slots, setSlots] = useState<ParkingSlot[]>([])
  const [selectedLocation, setSelectedLocation] = useState<string>("All")
  const [selectedSlot, setSelectedSlot] = useState<ParkingSlot | null>(null)
  const [qrInput, setQrInput] = useState("")
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string } | null>(null)
  const [showScanner, setShowScanner] = useState(false)
  const [showMap, setShowMap] = useState(true)
  const [showTips, setShowTips] = useState(true)

  const selectedSlotRef = useRef<ParkingSlot | null>(null)
  selectedSlotRef.current = selectedSlot

  // ── Sync with Firebase (Replaces Polling) ───────────────────────────
  useEffect(() => {
    const userData = localStorage.getItem("surepark_user")
    if (!userData) { router.push("/login"); return }
    setUser(JSON.parse(userData))

    const slotsRef = ref(db, "slots")

    // Real-time listener: This triggers instantly when ESP32 updates Firebase
    const unsubscribe = onValue(slotsRef, (snapshot) => {
      const data = snapshot.val()
      if (data) {
        const firebaseSlots = Object.keys(data).map((key) => ({
          ...data[key],
          id: parseInt(key),
        }))
        setSlots(firebaseSlots)
        
        // Auto-update the modal if it's open
        if (selectedSlotRef.current) {
          const updated = firebaseSlots.find(s => s.id === selectedSlotRef.current?.id)
          if (updated) setSelectedSlot(updated)
        }
      } else {
        // If DB is empty, initialize with defaults
        set(ref(db, "slots"), DEFAULT_SLOTS)
      }
    })

    return () => unsubscribe()
  }, [router])

  // ── Firebase Update Function ────────────────────────────────────────
  const patchApi = async (slotId: number, patch: Partial<ParkingSlot>) => {
    try {
      const slotRef = ref(db, `slots/${slotId}`)
      await update(slotRef, patch)
    } catch (error) {
      console.error("Firebase update failed:", error)
    }
  }

  // ── Handlers ────────────────────────────────────────────────────────
  const handleLogout = () => {
    localStorage.removeItem("surepark_user")
    router.push("/login")
  }

  const handleReserve = async (slot: ParkingSlot) => {
    if (slot.status !== "available") return
    await patchApi(slot.id, { 
      status: "reserved", 
      reservedBy: user.email, 
      reservedAt: Date.now(), 
      bollardUp: true 
    })
  }

  const handlePayment = async (slot: ParkingSlot) => {
    const qrToken = `SP-${slot.id}-${Date.now().toString(36).toUpperCase()}`
    await patchApi(slot.id, { paid: true, activeQrToken: qrToken })
  }

  const handleBollardToggle = async (slot: ParkingSlot) => {
    if (!slot.paid) return
    await patchApi(slot.id, { bollardUp: !slot.bollardUp })
  }

  const handleReset = async () => {
    await set(ref(db, "slots"), DEFAULT_SLOTS)
    setSelectedSlot(null)
    setScanResult(null)
  }

  // ── Helper UI Logic ────────────────────────────────────────────────
  const filteredSlots = selectedLocation === "All" ? slots : slots.filter((s) => s.location === selectedLocation)

  const stats = {
    available: filteredSlots.filter((s) => s.status === "available").length,
    reserved: filteredSlots.filter((s) => s.status === "reserved").length,
    occupied: filteredSlots.filter((s) => s.status === "occupied").length,
  }

  const getTimeRemaining = (reservedAt: number) => {
    const remaining = 15 * 60 * 1000 - (Date.now() - reservedAt)
    if (remaining <= 0) return "Expired"
    const mins = Math.floor(remaining / 60000)
    const secs = Math.floor((remaining % 60000) / 1000)
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  if (!user) return <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">Loading...</div>

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center">
              <Car className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">SurePark Baguio</h1>
              <p className="text-slate-400 text-sm">Welcome, {user.name || user.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleReset} className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors">
              <RefreshCw className="w-4 h-4" /> Reset
            </button>
            <button onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors">
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>

        {/* Stats Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-green-900/30 border border-green-700 rounded-lg p-6 flex items-center justify-between">
            <div><p className="text-green-400 text-sm">Available</p><p className="text-3xl font-bold text-white">{stats.available}</p></div>
            <CheckCircle2 className="w-8 h-8 text-green-500" />
          </div>
          <div className="bg-yellow-900/30 border border-yellow-700 rounded-lg p-6 flex items-center justify-between">
            <div><p className="text-yellow-400 text-sm">Reserved</p><p className="text-3xl font-bold text-white">{stats.reserved}</p></div>
            <Clock className="w-8 h-8 text-yellow-500" />
          </div>
          <div className="bg-red-900/30 border border-red-700 rounded-lg p-6 flex items-center justify-between">
            <div><p className="text-red-400 text-sm">Occupied</p><p className="text-3xl font-bold text-white">{stats.occupied}</p></div>
            <Car className="w-8 h-8 text-red-500" />
          </div>
        </div>

        {/* Slots Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSlots.map((slot) => (
            <div key={slot.id} className={`rounded-lg p-6 border ${
              slot.status === "available" ? "bg-slate-800 border-green-700" :
              slot.status === "reserved" ? "bg-slate-800 border-yellow-700" : "bg-red-950/30 border-red-700"
            }`}>
              <div className="flex justify-between mb-4">
                <h3 className="text-xl font-bold text-white">{slot.name}</h3>
                <span className="px-2 py-1 rounded text-xs bg-slate-900 text-white uppercase">{slot.status}</span>
              </div>
              <p className="text-2xl font-bold text-white mb-4">₱{slot.price}<span className="text-sm font-normal text-slate-400">/hr</span></p>
              <button 
                onClick={() => setSelectedSlot(slot)}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
              >
                View Details
              </button>
            </div>
          ))}
        </div>

        {/* Modal */}
        {selectedSlot && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <div className="bg-slate-800 p-6 rounded-xl max-w-sm w-full border border-slate-700">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-white">{selectedSlot.name}</h2>
                <button onClick={() => setSelectedSlot(null)}><XCircle className="text-slate-400" /></button>
              </div>
              
              <div className="space-y-4">
                <p className="text-slate-300">Location: {selectedSlot.location}</p>
                
                {selectedSlot.status === "available" && (
                  <button onClick={() => handleReserve(selectedSlot)} className="w-full py-3 bg-green-600 text-white rounded-lg font-bold">RESERVE NOW</button>
                )}

                {selectedSlot.status === "reserved" && !selectedSlot.paid && (
                  <button onClick={() => handlePayment(selectedSlot)} className="w-full py-3 bg-yellow-600 text-white rounded-lg font-bold">PAY ₱{selectedSlot.price}</button>
                )}

                {selectedSlot.paid && selectedSlot.status === "reserved" && (
                  <div className="text-center space-y-4">
                    <div className="p-4 bg-white rounded-lg inline-block">
                      <QrCode size={120} className="text-black" />
                      <p className="text-black text-xs mt-2 font-mono">{selectedSlot.activeQrToken}</p>
                    </div>
                    <button 
                      onClick={() => handleBollardToggle(selectedSlot)}
                      className={`w-full py-3 rounded-lg font-bold ${selectedSlot.bollardUp ? 'bg-orange-600' : 'bg-blue-600'}`}
                    >
                      {selectedSlot.bollardUp ? "LOWER BOLLARD" : "RAISE BOLLARD"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}