import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Camera,
  Check,
  CheckSquare,
  Compass,
  Edit2,
  Flame,
  NotebookPen,
  Trash2,
  Upload,
  User,
  Wind,
} from 'lucide-react';
import { TROPHIES } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import {
  getTimePhase,
  greetingForPhase,
  isSafeImageUrl,
  levelFromXP,
} from '../utils/helpers';
import { compressImageFile } from '../utils/mediaUtils';
import {
  AnimatedModal,
  AnimatedProgressBar,
  softEase,
} from '../components/MotionPrimitives';
import {
  HeaderActions,
  HeaderPrimaryButton,
  HeaderSubtitle,
} from '../components/HeaderSlot';

export const ProfileView: React.FC = () => {
  const { state, updateProfile, toast } = useSoftHour();
  const fileRef = useRef<HTMLInputElement>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [mottoDraft, setMottoDraft] = useState('');
  const [bioDraft, setBioDraft] = useState('');
  const [avatarDraft, setAvatarDraft] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [draftAvatarFailed, setDraftAvatarFailed] = useState(false);

  const profileName = (state.profile?.name || '').trim();
  const profileAvatar = (state.profile?.avatar || '').trim();
  const profileBio = (state.profile?.bio || '').trim();
  const profileMotto = (state.profile?.motto || '').trim();

  const hasValidAvatar = Boolean(profileAvatar) && isSafeImageUrl(profileAvatar) && !avatarFailed;
  const hasValidDraftAvatar =
    Boolean(avatarDraft) && isSafeImageUrl(avatarDraft) && !draftAvatarFailed;

  useEffect(() => {
    setAvatarFailed(false);
  }, [profileAvatar]);

  useEffect(() => {
    setDraftAvatarFailed(false);
  }, [avatarDraft]);

  const getInitials = (label: string) => {
    const clean = label.trim();
    if (!clean) return '';
    return clean
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  };

  const initials = useMemo(() => getInitials(profileName), [profileName]);
  const draftInitials = useMemo(() => getInitials(nameDraft), [nameDraft]);

  const openEditor = () => {
    setNameDraft(profileName);
    setMottoDraft(profileMotto);
    setBioDraft(profileBio);
    setAvatarDraft(profileAvatar);
    setEditOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please choose an image file', 'warn');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 320, 0.82);
      if (!isSafeImageUrl(compressed)) {
        toast('Could not use that image', 'warn');
        return;
      }
      if (editOpen) {
        setAvatarDraft(compressed);
      } else {
        updateProfile({ avatar: compressed });
        toast('Profile picture updated', 'good');
      }
    } catch {
      toast('Could not load image', 'warn');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name: nameDraft,
      motto: mottoDraft,
      bio: bioDraft,
      avatar: avatarDraft,
    });
    setEditOpen(false);
    toast('Profile updated', 'good');
  };

  // Live derived stats
  const lv = levelFromXP(state.xp);
  const xpPct = state.xp % 100;
  const bestStreak = useMemo(
    () => state.habits.reduce((max, h) => Math.max(max, Number(h.streak) || 0), 0),
    [state.habits]
  );
  const completedTasks = useMemo(
    () => state.tasks.filter((t) => t.done).length,
    [state.tasks]
  );
  const booksFinished = useMemo(
    () => state.books.filter((b) => b.pages > 0 && b.read >= b.pages).length,
    [state.books]
  );
  const chaptersWritten = useMemo(
    () =>
      state.books.reduce(
        (sum, b) =>
          sum + (b.chapters || []).filter((ch) => ch.content.trim().length > 0).length,
        0
      ),
    [state.books]
  );
  const mindfulMinutes = state.meditation?.totalMinutes || 0;
  const meditationSessions = state.meditation?.sessions || 0;

  const stats = [
    {
      label: 'Best streak',
      value: `${bestStreak}`,
      detail: bestStreak === 1 ? '1 day' : `${state.habits.length} active habits`,
      icon: Flame,
    },
    {
      label: 'Tasks completed',
      value: `${completedTasks}`,
      detail: `${state.tasks.length - completedTasks} open`,
      icon: CheckSquare,
    },
    {
      label: 'Journal entries',
      value: `${state.journal.length}`,
      detail: `${state.journalBlankPages.length} blank pages`,
      icon: NotebookPen,
    },
    {
      label: 'Mindful minutes',
      value: `${mindfulMinutes}`,
      detail: `${meditationSessions} ${meditationSessions === 1 ? 'session' : 'sessions'}`,
      icon: Wind,
    },
    {
      label: 'Books finished',
      value: `${booksFinished}`,
      detail: `${chaptersWritten} ${chaptersWritten === 1 ? 'chapter' : 'chapters'} written`,
      icon: BookOpen,
    },
    {
      label: 'Vision nodes',
      value: `${state.vision.length}`,
      detail: state.visionCenter?.name || 'My Life',
      icon: Compass,
    },
  ];

  const previewGreeting = useMemo(() => {
    const base = greetingForPhase(getTimePhase(new Date()));
    const clean = nameDraft.trim();
    return clean ? `${base}, ${clean}` : base;
  }, [nameDraft]);

  return (
    <div className="flex flex-col gap-5">
      <HeaderSubtitle text={`Lv ${lv} · ${state.xp} XP`} />
      <HeaderActions>
        <HeaderPrimaryButton
          label="Edit profile"
          icon={<Edit2 className="h-3.5 w-3.5" />}
          onClick={openEditor}
        />
      </HeaderActions>

      {/* Hidden shared file input */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Identity Hero Banner */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: softEase }}
        className="soft-card relative overflow-hidden p-6 sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-70"
          style={{
            background: 'radial-gradient(circle, var(--accent-soft) 0%, transparent 70%)',
          }}
        />

        <div className="relative flex flex-col sm:flex-row sm:items-center gap-6">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label={hasValidAvatar ? 'Change profile picture' : 'Upload profile picture'}
            title={hasValidAvatar ? 'Change profile picture' : 'Upload profile picture'}
            className="group relative h-24 w-24 sm:h-28 sm:w-28 rounded-full overflow-hidden border-2 cursor-pointer grid place-items-center shrink-0 transition-transform active:scale-95"
            style={{
              borderColor: 'var(--border)',
              background: 'var(--surface-2)',
              color: 'var(--text)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {hasValidAvatar ? (
              <img
                src={profileAvatar}
                alt={profileName || 'Profile picture'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : initials ? (
              <span className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                {initials}
              </span>
            ) : (
              <User className="h-10 w-10" style={{ color: 'var(--muted)' }} />
            )}
            <span className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera className="h-6 w-6" />
            </span>
          </button>

          <div className="flex-1 min-w-0">
            <h2
              className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight break-words"
              style={{ color: 'var(--text)', textWrap: 'balance' }}
            >
              {profileName || 'Set your name'}
            </h2>

            {profileMotto ? (
              <p
                className="mt-1.5 text-sm sm:text-base italic font-medium"
                style={{ color: 'var(--accent)' }}
              >
                “{profileMotto}”
              </p>
            ) : (
              <p className="mt-1.5 text-sm italic" style={{ color: 'var(--muted)' }}>
                Add a personal motto to guide your days.
              </p>
            )}

            <p
              className="mt-3 text-sm leading-relaxed max-w-[65ch]"
              style={{ color: profileBio ? 'var(--text)' : 'var(--muted)' }}
            >
              {profileBio ||
                'Click Edit profile to write a short bio, choose a motto, and personalize your greeting on Today.'}
            </p>
          </div>
        </div>
      </motion.section>

      {/* Level & XP Progress */}
      <section className="soft-card p-5 sm:p-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2.5">
            <h2 className="section-label">Progress</h2>
            <span
              className="font-display text-lg font-bold tabular-nums"
              style={{ color: 'var(--text)' }}
            >
              Level {lv}
            </span>
          </div>
          <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
            {state.xp} XP · {100 - xpPct} XP to Level {lv + 1}
          </span>
        </div>
        <AnimatedProgressBar percent={xpPct} height={10} />
      </section>

      {/* Life Stats Grid */}
      <section className="soft-card p-5 sm:p-6">
        <h2 className="section-label mb-4">Life stats</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
          {stats.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex flex-col gap-1 pb-4 border-b"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                    {item.label}
                  </span>
                  <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                </div>
                <div
                  className="font-display text-2xl font-extrabold tabular-nums tracking-tight"
                  style={{ color: 'var(--text)' }}
                >
                  {item.value}
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                  {item.detail}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Trophies Showcase */}
      <section className="soft-card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="section-label">Trophies</h2>
          <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
            {state.trophies.length} / {TROPHIES.length} unlocked
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
          {TROPHIES.map((tr) => {
            const unlocked = state.trophies.includes(tr.id);
            return (
              <motion.div
                key={tr.id}
                animate={{ opacity: unlocked ? 1 : 0.56 }}
                className="flex items-center gap-3 py-3 border-b"
                style={{ borderColor: 'var(--border)' }}
              >
                <div
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xl transition-all"
                  style={{
                    background: unlocked ? 'var(--accent-soft)' : 'var(--surface-2)',
                    filter: unlocked ? 'none' : 'grayscale(1)',
                  }}
                >
                  {tr.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
                    {tr.name}
                  </div>
                  <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                    {tr.desc}
                  </div>
                </div>
                {unlocked && (
                  <span
                    className="grid h-5.5 w-5.5 shrink-0 place-items-center rounded-full text-white"
                    style={{ background: 'var(--good)' }}
                    aria-label="Unlocked"
                  >
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                )}
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Edit Profile Modal */}
      <AnimatedModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit profile"
        subtitle="Saved privately on this device."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          {/* Avatar + Live Greeting Preview */}
          <div
            className="flex items-center gap-4 p-3.5 rounded-2xl"
            style={{ background: 'var(--surface-2)' }}
          >
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Choose profile photo"
              className="group relative h-16 w-16 rounded-full overflow-hidden border-2 cursor-pointer grid place-items-center shrink-0"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--card)',
                color: 'var(--text)',
              }}
            >
              {hasValidDraftAvatar ? (
                <img
                  src={avatarDraft}
                  alt="Preview"
                  referrerPolicy="no-referrer"
                  onError={() => setDraftAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : draftInitials ? (
                <span className="font-display text-lg font-bold">{draftInitials}</span>
              ) : (
                <User className="h-6 w-6" style={{ color: 'var(--muted)' }} />
              )}
              <span className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera className="h-4 w-4" />
              </span>
            </button>

            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                Today greeting preview
              </div>
              <div
                className="font-display text-sm font-bold truncate"
                style={{ color: 'var(--text)' }}
              >
                {previewGreeting}
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="soft-btn-ghost border !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--card)' }}
                >
                  <Upload className="h-3 w-3" />
                  <span>{hasValidDraftAvatar ? 'Change' : 'Upload'}</span>
                </button>
                {hasValidDraftAvatar && (
                  <button
                    type="button"
                    onClick={() => setAvatarDraft('')}
                    className="soft-btn-ghost soft-btn-danger !py-1 !px-2 text-xs inline-flex items-center gap-1"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Display name
            </span>
            <input
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={60}
              placeholder="e.g. Alex"
              className="soft-input w-full"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                Personal motto
              </span>
              <span className="font-mono-num text-[11px]" style={{ color: 'var(--muted)' }}>
                {mottoDraft.length}/120
              </span>
            </div>
            <input
              value={mottoDraft}
              onChange={(e) => setMottoDraft(e.target.value)}
              maxLength={120}
              placeholder="A quiet line you live by"
              className="soft-input w-full"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                Short bio
              </span>
              <span className="font-mono-num text-[11px]" style={{ color: 'var(--muted)' }}>
                {bioDraft.length}/280
              </span>
            </div>
            <textarea
              value={bioDraft}
              onChange={(e) => setBioDraft(e.target.value)}
              maxLength={280}
              rows={3}
              placeholder="Write a few lines about what you're focused on…"
              className="soft-input w-full resize-none"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="soft-btn-ghost"
            >
              Cancel
            </button>
            <button type="submit" className="soft-btn-primary">
              Save profile
            </button>
          </div>
        </form>
      </AnimatedModal>
    </div>
  );
};
