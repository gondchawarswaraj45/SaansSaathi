import { useState, useEffect } from 'react'
import {
  Users,
  Plus,
  Heart,
  CheckCircle,
  Edit2,
  Trash2,
  Loader2,
  ShieldCheck,
  Activity,
} from 'lucide-react'
import toast from 'react-hot-toast'
import BackButton from '@/components/common/BackButton'
import { familyApi, type FamilyProtectionPlan } from '@/api/familyApi'
import { locationApi } from '@/api/locationApi'
import { airQualityApi } from '@/api/airQualityApi'
import type { FamilyMember } from '@/types'

interface MemberFormState {
  id?: number
  name: string
  ageGroup: 'CHILD' | 'ADULT' | 'SENIOR'
  birthYear: string
  sensitiveCategory: 'NONE' | 'RESPIRATORY' | 'CARDIOVASCULAR' | 'BOTH'
  dailyOutdoorHours: number
  exercisePreference: 'OUTDOOR' | 'INDOOR' | 'NONE'
  workScheduleStart: string
  workScheduleEnd: string
}

const EMPTY_FORM: MemberFormState = {
  name: '',
  ageGroup: 'ADULT',
  birthYear: '',
  sensitiveCategory: 'NONE',
  dailyOutdoorHours: 1,
  exercisePreference: 'INDOOR',
  workScheduleStart: '',
  workScheduleEnd: '',
}

export default function FamilyPage() {
  const [familyName, setFamilyName] = useState('')
  const [editingGroup, setEditingGroup] = useState(false)
  const [groupInput, setGroupInput] = useState('')

  const [members, setMembers] = useState<FamilyMember[]>([])
  const [protectionPlan, setProtectionPlan] = useState<FamilyProtectionPlan | null>(null)
  const [liveAqi, setLiveAqi] = useState<number>(0)
  const [locationLabel, setLocationLabel] = useState<string>('your area')
  const [isLoading, setIsLoading] = useState(true)

  const [showModal, setShowModal] = useState(false)
  const [formState, setFormState] = useState<MemberFormState>(EMPTY_FORM)
  const [isSaving, setIsSaving] = useState(false)

  const loadAll = async () => {
    setIsLoading(true)
    try {
      // Determine user's real primary location AQI first
      let targetAqi = 0
      try {
        const locs = await locationApi.getLocations()
        const primary = locs.find((l) => l.primary || l.isPrimary) || locs[0]
        if (primary) {
          setLocationLabel(primary.areaName || primary.name)
          const aq = await airQualityApi.getCurrent({
            city: primary.name,
            lat: primary.latitude,
            lng: primary.longitude,
          })
          if (aq?.aqi !== undefined) targetAqi = aq.aqi
        } else {
          const aq = await airQualityApi.getCurrent()
          if (aq?.aqi !== undefined) {
            targetAqi = aq.aqi
            setLocationLabel(aq.locationName)
          }
        }
      } catch {
        // Ignore telemetry fetch fallback
      }
      setLiveAqi(targetAqi)

      const [group, memberList, plan] = await Promise.all([
        familyApi.getGroup().catch(() => null),
        familyApi.getMembers(),
        familyApi.getProtectionPlan(targetAqi).catch(() => null),
      ])

      if (group?.familyName) {
        setFamilyName(group.familyName)
        setGroupInput(group.familyName)
      }
      setMembers(memberList || [])
      setProtectionPlan(plan)
    } catch (err) {
      console.error('Failed to load family data', err)
      toast.error('Could not load household profiles from server.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const openAddModal = () => {
    setFormState(EMPTY_FORM)
    setShowModal(true)
  }

  const openEditModal = (m: FamilyMember) => {
    setFormState({
      id: m.id,
      name: m.name,
      ageGroup: m.ageGroup,
      birthYear: m.birthYear ? String(m.birthYear) : '',
      sensitiveCategory: m.sensitiveCategory || 'NONE',
      dailyOutdoorHours: m.dailyOutdoorHours ?? 1,
      exercisePreference: m.exercisePreference || 'NONE',
      workScheduleStart: m.workScheduleStart ? m.workScheduleStart.slice(0, 5) : '',
      workScheduleEnd: m.workScheduleEnd ? m.workScheduleEnd.slice(0, 5) : '',
    })
    setShowModal(true)
  }

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formState.name.trim()) {
      toast.error('Member name is required')
      return
    }
    setIsSaving(true)
    try {
      const payload: Partial<FamilyMember> = {
        name: formState.name.trim(),
        ageGroup: formState.ageGroup,
        birthYear: formState.birthYear ? Number(formState.birthYear) : undefined,
        sensitiveCategory: formState.sensitiveCategory,
        dailyOutdoorHours: Number(formState.dailyOutdoorHours) || 1,
        exercisePreference: formState.exercisePreference,
        workScheduleStart: formState.workScheduleStart || undefined,
        workScheduleEnd: formState.workScheduleEnd || undefined,
      }

      if (formState.id) {
        await familyApi.updateMember(formState.id, payload)
        toast.success(`Updated profile for ${formState.name}`)
      } else {
        await familyApi.addMember(payload)
        toast.success(`Enrolled ${formState.name} into Protection Matrix`)
      }
      setShowModal(false)
      await loadAll()
    } catch (err) {
      console.error('Failed to save family member', err)
      toast.error('Failed to save family member details.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteMember = async (id: number, name: string) => {
    try {
      await familyApi.deleteMember(id)
      toast.success(`Removed ${name} from active household profiles`)
      await loadAll()
    } catch (err) {
      toast.error('Failed to remove member')
    }
  }

  const handleSaveGroupName = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!groupInput.trim()) return
    try {
      const updated = await familyApi.saveGroup(groupInput.trim())
      setFamilyName(updated.familyName)
      setEditingGroup(false)
      toast.success('Household name updated!')
    } catch {
      toast.error('Could not update household name')
    }
  }

  const formatSensitivityLabel = (cat: string) => {
    switch (cat) {
      case 'RESPIRATORY':
        return 'Asthma / Respiratory Sensitivity'
      case 'CARDIOVASCULAR':
        return 'Cardiovascular / BP Sensitivity'
      case 'BOTH':
        return 'Dual Respiratory & Cardiac Sensitivity'
      default:
        return 'No pre-existing condition reported'
    }
  }

  return (
    <div className="page-container space-y-8 animate-fade-in pb-12">
      <BackButton />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-border">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Users className="w-6 h-6 text-brand-green-600" />
              {familyName || 'Family Protection Matrix'}
            </h1>
            {!editingGroup && (
              <button
                type="button"
                onClick={() => setEditingGroup(true)}
                className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-border"
                title="Rename household group"
              >
                <Edit2 className="w-3 h-3" /> Rename
              </button>
            )}
          </div>
          {editingGroup && (
            <form onSubmit={handleSaveGroupName} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={groupInput}
                onChange={(e) => setGroupInput(e.target.value)}
                placeholder="Enter household name"
                className="px-3 py-1 rounded-lg border border-border bg-background text-xs"
                required
              />
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-brand-green-600 text-white text-xs font-semibold"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingGroup(false)}
                className="px-2.5 py-1 rounded-lg border border-border text-xs"
              >
                Cancel
              </button>
            </form>
          )}
          <p className="text-xs sm:text-sm text-muted-foreground">
            Personalized clinical precautions calibrated for <strong>{locationLabel}</strong> (Live AQI: <strong>{liveAqi}</strong>).
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="px-4 py-2.5 rounded-xl bg-brand-green-600 text-white font-semibold text-sm hover:bg-brand-green-700 shadow-sm flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Family Member
        </button>
      </div>

      {/* Live Calibrated Summary Banner */}
      {protectionPlan && members.length > 0 && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-4 flex-wrap text-xs">
          <div className="flex items-center gap-2.5 text-emerald-900 dark:text-emerald-200">
            <Activity className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{protectionPlan.overallRiskSummary}</span>
          </div>
          <span className="font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-card border border-border text-foreground text-[10px]">
            Category: {protectionPlan.aqiCategory.replace('_', ' ')}
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="py-16 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-brand-green-600" />
          Loading enrolled household profiles...
        </div>
      ) : members.length === 0 ? (
        /* Empty State with Editorial Family Poster */
        <div className="rounded-3xl bg-card border border-border overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-12 items-center">
          <div className="md:col-span-5 h-64 md:h-full bg-emerald-950">
            <img
              src="/images/poster-family-protection.jpg"
              alt="Enroll your real family members"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-7 p-8 sm:p-10 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-brand-green-100 text-brand-green-800 dark:bg-brand-green-950 dark:text-brand-green-300">
              <ShieldCheck className="w-3.5 h-3.5" /> Real Household Enrollment
            </span>
            <h2 className="text-xl font-bold text-foreground">No Family Members Enrolled Yet</h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Every person responds differently to airborne particulates depending on age, cardiovascular health, asthma history, and outdoor commute hours. Add yourself and your family members so SaansSaathi can compute personalized CPCB protection rules.
            </p>
            <button
              onClick={openAddModal}
              className="px-5 py-3 rounded-xl bg-brand-green-600 hover:bg-brand-green-700 text-white font-bold text-xs inline-flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Enroll Your First Household Member
            </button>
          </div>
        </div>
      ) : (
        /* Enrolled Member Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {members.map((member) => {
            const plan = protectionPlan?.memberPlans.find((p) => p.memberId === member.id)
            const riskLevel = plan?.riskLevel || (liveAqi > 300 ? 'HIGH' : liveAqi > 200 ? 'MEDIUM' : 'LOW')
            const precautions = plan?.precautions || [
              'Keep track of daily live AQI updates before outdoor activity.',
            ]

            return (
              <div
                key={member.id}
                className="p-6 rounded-3xl bg-card border border-border shadow-sm flex flex-col justify-between space-y-4 relative overflow-hidden"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-base ${
                        member.ageGroup === 'CHILD'
                          ? 'bg-brand-sky-100 text-brand-sky-700 dark:bg-brand-sky-950 dark:text-brand-sky-300'
                          : member.ageGroup === 'SENIOR'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-brand-green-100 text-brand-green-700 dark:bg-brand-green-950 dark:text-brand-green-300'
                      }`}
                    >
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-foreground">{member.name}</h3>
                      <p className="text-xs text-muted-foreground font-medium">
                        {member.ageGroup}
                        {member.birthYear ? ` • Born ${member.birthYear}` : ''} • Prefers {member.exercisePreference}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full shrink-0 ${
                      riskLevel === 'CRITICAL'
                        ? 'bg-red-100 text-red-700 border border-red-300 dark:bg-red-950 dark:text-red-300'
                        : riskLevel === 'HIGH'
                        ? 'bg-amber-100 text-amber-700 border border-amber-300 dark:bg-amber-950 dark:text-amber-300'
                        : riskLevel === 'MEDIUM'
                        ? 'bg-sky-100 text-sky-700 border border-sky-300 dark:bg-sky-950 dark:text-sky-300'
                        : 'bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300'
                    }`}
                  >
                    {riskLevel} RISK TODAY
                  </span>
                </div>

                {/* Health Sensitivity Callout */}
                <div className="p-3 rounded-xl bg-muted/60 text-xs flex items-center gap-2 text-muted-foreground">
                  <Heart className="w-4 h-4 text-red-500 shrink-0" />
                  <span>
                    <strong>Sensitivity:</strong> {formatSensitivityLabel(member.sensitiveCategory)}
                  </span>
                </div>

                {/* Tailored Precautions List */}
                <div className="space-y-2 flex-1">
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                    Targeted Protection Measures:
                  </span>
                  <ul className="space-y-2 text-xs text-muted-foreground">
                    {precautions.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle className="w-4 h-4 text-brand-green-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Outdoor exposure: {member.dailyOutdoorHours} hrs/day
                    {member.workScheduleStart ? ` • ${member.workScheduleStart.slice(0, 5)}` : ''}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openEditModal(member)}
                      className="text-brand-green-600 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMember(member.id, member.name)}
                      className="text-rose-600 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Member Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-card border border-border p-6 rounded-3xl max-w-lg w-full space-y-4 shadow-2xl my-auto">
            <h3 className="text-lg font-bold">
              {formState.id ? 'Update Family Member Details' : 'Enroll Family Member'}
            </h3>
            <form onSubmit={handleSaveMember} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase">Full Name &amp; Relation *</label>
                  <input
                    type="text"
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="Enter member name"
                    required
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase">Birth Year (Optional)</label>
                  <input
                    type="number"
                    min={1920}
                    max={new Date().getFullYear()}
                    value={formState.birthYear}
                    onChange={(e) => setFormState({ ...formState, birthYear: e.target.value })}
                    placeholder="e.g., 1988"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase">Age Group</label>
                  <select
                    value={formState.ageGroup}
                    onChange={(e) => setFormState({ ...formState, ageGroup: e.target.value as any })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  >
                    <option value="CHILD">Child (&lt; 14 yrs)</option>
                    <option value="ADULT">Adult (15 - 59 yrs)</option>
                    <option value="SENIOR">Senior Citizen (60+ yrs)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase">Health Sensitivity</label>
                  <select
                    value={formState.sensitiveCategory}
                    onChange={(e) => setFormState({ ...formState, sensitiveCategory: e.target.value as any })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  >
                    <option value="NONE">None reported</option>
                    <option value="RESPIRATORY">Asthma / Respiratory</option>
                    <option value="CARDIOVASCULAR">Cardiovascular / BP</option>
                    <option value="BOTH">Respiratory + Cardiac</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase">Daily Outdoor Hours</label>
                  <input
                    type="number"
                    min={0}
                    max={16}
                    value={formState.dailyOutdoorHours}
                    onChange={(e) => setFormState({ ...formState, dailyOutdoorHours: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase">Exercise Preference</label>
                  <select
                    value={formState.exercisePreference}
                    onChange={(e) => setFormState({ ...formState, exercisePreference: e.target.value as any })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  >
                    <option value="INDOOR">Indoor Workouts</option>
                    <option value="OUTDOOR">Outdoor Walks / Runs</option>
                    <option value="NONE">None / Sedentary</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase">Commute / School Start</label>
                  <input
                    type="time"
                    value={formState.workScheduleStart}
                    onChange={(e) => setFormState({ ...formState, workScheduleStart: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase">Return Time</label>
                  <input
                    type="time"
                    value={formState.workScheduleEnd}
                    onChange={(e) => setFormState({ ...formState, workScheduleEnd: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-brand-green-600 text-white text-sm font-bold hover:bg-brand-green-700 disabled:opacity-60 cursor-pointer"
                >
                  {isSaving ? 'Saving...' : 'Save Member Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
