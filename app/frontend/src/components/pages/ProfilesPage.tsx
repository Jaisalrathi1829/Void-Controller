import { useState } from "react";
import { Plus, Trash2, Waves } from "lucide-react";
import { Button, Panel, Range, SegmentedControl, TextField } from "../primitives";
import { Modal } from "../Modal";
import { useApp, type EqValues, type NoiseMode, type Profile } from "../../store";

const noiseOptions: { value: NoiseMode; label: string }[] = [
  { value: "quiet", label: "Quiet" },
  { value: "aware", label: "Aware" },
  { value: "custom", label: "Custom" },
];

const blank = (): Profile => ({
  id: "",
  name: "",
  eq: { bass: 0, mid: 0, treble: 0 },
  noise: "quiet",
  windBlock: false,
  lastUsed: "Never",
});

export function ProfilesPage() {
  const { profiles, addProfile, updateProfile, deleteProfile, applyProfile } = useApp();
  const [editing, setEditing] = useState<Profile | null>(null);
  const [isNew, setIsNew] = useState(false);
  // The card last applied, and how many times: its edge glows once each time.
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null);
  const apply = (p: Profile) => {
    setFlash((f) => ({ id: p.id, n: (f?.n ?? 0) + 1 }));
    void applyProfile(p);
  };

  const openNew = () => { setEditing(blank()); setIsNew(true); };
  const openEdit = (p: Profile) => { setEditing({ ...p }); setIsNew(false); };

  const save = () => {
    if (!editing) return;
    if (isNew) addProfile({ ...editing, id: crypto.randomUUID() });
    else updateProfile(editing);
    setEditing(null);
  };

  const fmt = (v: number) => (v > 0 ? `+${v}` : `${v}`);

  return (
    <div className="mx-auto max-w-3xl">
      {profiles.length > 0 && (
        <div className="fade-up mb-5 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Your noise mode and EQ, in one tap.</p>
          <Button icon={<Plus className="size-4" />} iconAnim="spin" onClick={openNew}>New Profile</Button>
        </div>
      )}

      {profiles.length === 0 ? (
        <Panel className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="float-soft flex size-14 items-center justify-center rounded-2xl bg-accent text-primary ring-1 ring-border">
            <Waves className="size-6" />
          </div>
          <div>
            <h3>No profiles yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Save your noise mode and EQ, then switch in one tap.</p>
          </div>
          <Button icon={<Plus className="size-4" />} iconAnim="spin" onClick={openNew}>Create Profile</Button>
        </Panel>
      ) : (
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2">
          {profiles.map((p) => (
            <Panel key={p.id} className="relative flex h-full flex-col p-5">
                {flash?.id === p.id && <span key={flash.n} aria-hidden className="flash-ring" />}
                <div className="flex items-start justify-between">
                  <div>
                    <h3>{p.name}</h3>
                    <div className="mt-0.5 text-xs text-muted-foreground">Last used {p.lastUsed}</div>
                  </div>
                  <button
                    onClick={() => deleteProfile(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="press group rounded-md p-1.5 text-muted-foreground outline-none transition-colors hover:bg-error-subtle hover:text-error focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Trash2 className="size-4 transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-rotate-12 group-hover:scale-110" />
                  </button>
                </div>

                <div className="my-4 grid grid-cols-3 gap-2 text-center">
                  {(["bass", "mid", "treble"] as const).map((b) => (
                    <div key={b} className="relative overflow-hidden rounded-lg bg-surface-2 py-2 ring-1 ring-inset ring-border">
                      {/* how far the band is set, as a fill rising from the middle */}
                      <span
                        aria-hidden
                        className="absolute inset-x-0 bottom-1/2 h-1/2 origin-bottom bg-chart-4/15 transition-transform duration-500"
                        style={{
                          transform: `scaleY(${Math.abs(p.eq[b]) / 10})`,
                          transformOrigin: p.eq[b] >= 0 ? "bottom" : "top",
                          bottom: p.eq[b] >= 0 ? "50%" : undefined,
                          top: p.eq[b] < 0 ? "50%" : undefined,
                        }}
                      />
                      <div className="relative text-sm tabular-nums">{fmt(p.eq[b])}</div>
                      <div className="relative text-[10px] uppercase tracking-wider text-muted-foreground">{b}</div>
                    </div>
                  ))}
                </div>

                <div className="mb-4 flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Noise</span>
                  <span className="rounded-md bg-accent px-2 py-0.5 text-xs capitalize text-accent-foreground">{p.noise}</span>
                </div>

                <div className="mt-auto flex gap-2">
                  <Button className="flex-1" onClick={() => apply(p)}>Apply</Button>
                  <Button variant="outline" onClick={() => openEdit(p)}>Edit</Button>
                </div>
            </Panel>
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={isNew ? "Create Profile" : "Edit Profile"}
        width={460}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save} disabled={!editing?.name?.trim()}>Save Profile</Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-5">
            <div>
              <label htmlFor="profile-name" className="mb-1.5 block">Name</label>
              <TextField
                id="profile-name"
                autoFocus
                value={editing.name}
                maxLength={40}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && editing.name.trim()) save();
                }}
                placeholder="e.g. Focus"
              />
            </div>
            <div className="space-y-4">
              {(["bass", "mid", "treble"] as const).map((b) => (
                <Range key={b} label={b.charAt(0).toUpperCase() + b.slice(1)} value={editing.eq[b]} min={-10} max={10}
                  leftLabel="−10" rightLabel="+10" displayValue={fmt(editing.eq[b])}
                  onChange={(v) => setEditing({ ...editing, eq: { ...editing.eq, [b]: v } as EqValues })} />
              ))}
            </div>
            <div>
              <label className="mb-2 block">Noise Control</label>
              <SegmentedControl options={noiseOptions} value={editing.noise}
                onChange={(n) => setEditing({ ...editing, noise: n })} className="w-full [&>button]:flex-1" />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
