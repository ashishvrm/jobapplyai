"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  User,
  FileText,
  Wrench,
  Shield,
  Briefcase,
  Save,
  Plus,
  X,
  Loader2,
  Check,
  Star,
  Upload,
  Trash2,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Profile {
  full_name: string;
  headline: string | null;
  phone: string | null;
  location: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  target_roles: string[] | null;
  target_locations: string[] | null;
  remote_preference: string | null;
  salary_min: number | null;
  salary_max: number | null;
}

interface Skill {
  id: string;
  skill_name: string;
  proficiency: string;
  years_used: number | null;
}

interface Credential {
  id: string;
  site_domain: string;
  username: string;
  created_at: string;
}

interface Resume {
  id: string;
  file_name: string;
  is_primary: boolean;
  parsed_data: Record<string, unknown> | null;
  created_at: string;
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [resumes, setResumes] = useState<Resume[]>([]);

  const supabase = createClient();

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [profileRes, skillsRes, credsRes, resumeRes] = await Promise.all([
      fetch("/api/profile"),
      fetch("/api/skills"),
      fetch("/api/credentials"),
      supabase.from("resumes").select("id, file_name, is_primary, parsed_data, created_at").order("created_at", { ascending: false }),
    ]);

    if (profileRes.ok) {
      const data = await profileRes.json();
      setProfile(data.profile);
    }
    if (skillsRes.ok) {
      const data = await skillsRes.json();
      setSkills(data.skills);
    }
    if (credsRes.ok) {
      const data = await credsRes.json();
      setCredentials(data.credentials);
    }
    if (resumeRes.data) {
      setResumes(resumeRes.data as unknown as Resume[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profile</h1>
        <p className="text-sm text-muted-foreground">
          Manage your personal info, resumes, skills, and preferences
        </p>
      </div>

      <Tabs defaultValue="personal">
        <TabsList>
          <TabsTrigger value="personal" className="gap-1.5">
            <User className="size-3.5" /> Personal Info
          </TabsTrigger>
          <TabsTrigger value="resumes" className="gap-1.5">
            <FileText className="size-3.5" /> Resumes
          </TabsTrigger>
          <TabsTrigger value="skills" className="gap-1.5">
            <Wrench className="size-3.5" /> Skills
          </TabsTrigger>
          <TabsTrigger value="credentials" className="gap-1.5">
            <Shield className="size-3.5" /> Credentials
          </TabsTrigger>
          <TabsTrigger value="preferences" className="gap-1.5">
            <Briefcase className="size-3.5" /> Preferences
          </TabsTrigger>
        </TabsList>

        <TabsContent value="personal">
          {profile && (
            <PersonalInfoSection profile={profile} onSaved={fetchData} />
          )}
        </TabsContent>

        <TabsContent value="resumes">
          <ResumesSection resumes={resumes} onChanged={fetchData} />
        </TabsContent>

        <TabsContent value="skills">
          <SkillsSection skills={skills} onChanged={fetchData} />
        </TabsContent>

        <TabsContent value="credentials">
          <CredentialsSection
            credentials={credentials}
            onChanged={fetchData}
          />
        </TabsContent>

        <TabsContent value="preferences">
          {profile && (
            <PreferencesSection profile={profile} onSaved={fetchData} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Section 1: Personal Info ────────────────────────────────────────────────

function PersonalInfoSection({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    full_name: profile.full_name ?? "",
    headline: profile.headline ?? "",
    phone: profile.phone ?? "",
    location: profile.location ?? "",
    linkedin_url: profile.linkedin_url ?? "",
    github_url: profile.github_url ?? "",
    portfolio_url: profile.portfolio_url ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    setSaving(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaving(false);
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      onSaved();
    }
  }

  const fields = [
    { key: "full_name", label: "Full Name", type: "text" },
    { key: "headline", label: "Headline", type: "text" },
    { key: "phone", label: "Phone", type: "tel" },
    { key: "location", label: "Location", type: "text" },
    { key: "linkedin_url", label: "LinkedIn URL", type: "url" },
    { key: "github_url", label: "GitHub URL", type: "url" },
    { key: "portfolio_url", label: "Portfolio URL", type: "url" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal Information</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(({ key, label, type }) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={key}>{label}</Label>
              <Input
                id={key}
                type={type}
                value={(form as Record<string, string>)[key]}
                onChange={(e) =>
                  setForm((f) => ({ ...f, [key]: e.target.value }))
                }
              />
            </div>
          ))}
        </div>
        <Button onClick={handleSave} disabled={saving} className="gap-1.5">
          {saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : saved ? (
            <Check className="size-4" />
          ) : (
            <Save className="size-4" />
          )}
          {saved ? "Saved!" : "Save Changes"}
        </Button>
      </CardContent>
    </Card>
  );
}

// ─── Section 2: Resumes ──────────────────────────────────────────────────────

function ResumesSection({
  resumes,
  onChanged,
}: {
  resumes: Resume[];
  onChanged: () => void;
}) {
  const supabase = createClient();
  const [uploading, setUploading] = useState(false);

  async function handleUpload(file: File) {
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      formData.append("user_id", user.id);
    }

    await fetch("/api/resume/upload", { method: "POST", body: formData });
    setUploading(false);
    onChanged();
  }

  async function setPrimary(resumeId: string) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    // Unset all primary
    await supabase
      .from("resumes")
      .update({ is_primary: false })
      .eq("user_id", user.id);

    // Set new primary
    await supabase
      .from("resumes")
      .update({ is_primary: true })
      .eq("id", resumeId);

    onChanged();
  }

  async function deleteResume(resumeId: string) {
    await supabase
      .from("resumes")
      .update({ is_active: false })
      .eq("id", resumeId);
    onChanged();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Resumes</CardTitle>
        <label>
          <input
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUpload(file);
            }}
          />
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={uploading}
            onClick={(e) => {
              const input = (e.currentTarget as HTMLElement)
                .closest("label")
                ?.querySelector("input") as HTMLInputElement;
              input?.click();
            }}
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}
            Upload Resume
          </Button>
        </label>
      </CardHeader>
      <CardContent>
        {resumes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No resumes uploaded yet. Upload your first resume to get started.
          </p>
        ) : (
          <div className="space-y-3">
            {resumes.map((resume) => (
              <div
                key={resume.id}
                className="flex items-center justify-between rounded-md border p-3"
              >
                <div className="flex items-center gap-3">
                  <FileText className="size-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{resume.file_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {resume.parsed_data
                        ? `${((resume.parsed_data as Record<string, unknown>).skills as string[])?.length ?? 0} skills extracted`
                        : "Not parsed"}
                    </p>
                  </div>
                  {resume.is_primary && (
                    <Badge className="bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400">
                      <Star className="mr-1 size-3" />
                      Primary
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {!resume.is_primary && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPrimary(resume.id)}
                      className="text-xs"
                    >
                      Set Primary
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteResume(resume.id)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Section 3: Skills ───────────────────────────────────────────────────────

function SkillsSection({
  skills,
  onChanged,
}: {
  skills: Skill[];
  onChanged: () => void;
}) {
  const [skillName, setSkillName] = useState("");
  const [proficiency, setProficiency] = useState("intermediate");
  const [yearsUsed, setYearsUsed] = useState("");
  const [adding, setAdding] = useState(false);

  async function handleAdd() {
    if (!skillName.trim()) return;
    setAdding(true);
    await fetch("/api/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        skill_name: skillName.trim(),
        proficiency,
        years_used: yearsUsed ? parseInt(yearsUsed, 10) : null,
      }),
    });
    setSkillName("");
    setYearsUsed("");
    setAdding(false);
    onChanged();
  }

  async function handleRemove(id: string) {
    await fetch(`/api/skills/${id}`, { method: "DELETE" });
    onChanged();
  }

  const proficiencyColors: Record<string, string> = {
    beginner: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    intermediate: "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400",
    advanced: "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400",
    expert: "bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-400",
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Skills</CardTitle>
        <p className="text-xs text-muted-foreground">
          Keep your skills updated — they&apos;re used for job scoring and resume tailoring.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add skill form */}
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="skill-name">Skill</Label>
            <Input
              id="skill-name"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="e.g. TypeScript"
              className="w-40"
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            />
          </div>
          <div className="space-y-1">
            <Label>Proficiency</Label>
            <Select value={proficiency} onValueChange={(v) => setProficiency(v ?? "intermediate")}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="beginner">Beginner</SelectItem>
                <SelectItem value="intermediate">Intermediate</SelectItem>
                <SelectItem value="advanced">Advanced</SelectItem>
                <SelectItem value="expert">Expert</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="years">Years</Label>
            <Input
              id="years"
              type="number"
              value={yearsUsed}
              onChange={(e) => setYearsUsed(e.target.value)}
              placeholder="—"
              className="w-16"
            />
          </div>
          <Button
            onClick={handleAdd}
            disabled={adding || !skillName.trim()}
            size="sm"
            className="gap-1"
          >
            {adding ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
            Add
          </Button>
        </div>

        <Separator />

        {/* Skills list */}
        {skills.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No skills added yet. Add skills to improve job matching accuracy.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <Badge
                key={skill.id}
                className={`gap-1 py-1 ${proficiencyColors[skill.proficiency] ?? ""}`}
              >
                {skill.skill_name}
                {skill.years_used != null && (
                  <span className="text-[10px] opacity-70">
                    {skill.years_used}y
                  </span>
                )}
                <button
                  onClick={() => handleRemove(skill.id)}
                  className="ml-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Section 4: Credentials Vault ────────────────────────────────────────────

function CredentialsSection({
  credentials,
  onChanged,
}: {
  credentials: Credential[];
  onChanged: () => void;
}) {
  const [domain, setDomain] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [masterPassword, setMasterPassword] = useState("");
  const [adding, setAdding] = useState(false);
  const [showForm, setShowForm] = useState(false);

  async function handleAdd() {
    if (!domain || !username || !password || !masterPassword) return;
    setAdding(true);

    try {
      // Encrypt password client-side
      const encoder = new TextEncoder();
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));

      const keyMaterial = await crypto.subtle.importKey(
        "raw",
        encoder.encode(masterPassword),
        "PBKDF2",
        false,
        ["deriveKey"]
      );

      const key = await crypto.subtle.deriveKey(
        { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
        keyMaterial,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt"]
      );

      const encrypted = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        encoder.encode(password)
      );

      const toBase64 = (buf: ArrayBuffer | Uint8Array) => {
        const bytes = new Uint8Array(buf);
        let binary = "";
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
      };

      await fetch("/api/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site_domain: domain.trim(),
          username: username.trim(),
          password_enc: toBase64(encrypted),
          iv: toBase64(iv),
          salt: toBase64(salt),
        }),
      });

      setDomain("");
      setUsername("");
      setPassword("");
      setMasterPassword("");
      setShowForm(false);
      onChanged();
    } catch {
      // Encryption failed
    }
    setAdding(false);
  }

  async function handleDelete(id: string) {
    await fetch(`/api/credentials/${id}`, { method: "DELETE" });
    onChanged();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="size-5" />
          Credentials Vault
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Your passwords are encrypted locally before storage. We never see your
          passwords.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Credentials list */}
        {credentials.length === 0 && !showForm && (
          <p className="text-sm text-muted-foreground">
            No stored credentials. Add credentials for sites where you apply to
            jobs.
          </p>
        )}

        {credentials.length > 0 && (
          <div className="space-y-2">
            {credentials.map((cred) => (
              <div
                key={cred.id}
                className="flex items-center justify-between rounded-md border p-3"
              >
                <div>
                  <p className="text-sm font-medium">{cred.site_domain}</p>
                  <p className="text-xs text-muted-foreground">
                    {cred.username}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(cred.id)}
                  className="text-red-500 hover:text-red-700"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Add credential form */}
        {showForm ? (
          <div className="space-y-3 rounded-md border bg-muted/30 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Site Domain</Label>
                <Input
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder="e.g. greenhouse.io"
                />
              </div>
              <div className="space-y-1">
                <Label>Username / Email</Label>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="your@email.com"
                />
              </div>
              <div className="space-y-1">
                <Label>Password</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Site password"
                />
              </div>
              <div className="space-y-1">
                <Label>Master Password</Label>
                <Input
                  type="password"
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  placeholder="Your encryption key"
                />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Master password is used to encrypt your credentials locally. It is
              never transmitted or stored.
            </p>
            <div className="flex gap-2">
              <Button
                onClick={handleAdd}
                disabled={adding || !domain || !username || !password || !masterPassword}
                size="sm"
                className="gap-1"
              >
                {adding ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Shield className="size-3.5" />
                )}
                Encrypt & Save
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowForm(true)}
            className="gap-1.5"
          >
            <Plus className="size-3.5" />
            Add Credential
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Section 5: Job Preferences ──────────────────────────────────────────────

function PreferencesSection({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: () => void;
}) {
  const [targetRoles, setTargetRoles] = useState<string[]>(
    profile.target_roles ?? []
  );
  const [roleInput, setRoleInput] = useState("");
  const [targetLocations, setTargetLocations] = useState<string[]>(
    profile.target_locations ?? []
  );
  const [locationInput, setLocationInput] = useState("");
  const [remotePref, setRemotePref] = useState(
    profile.remote_preference ?? "any"
  );
  const [salaryMin, setSalaryMin] = useState(
    profile.salary_min?.toString() ?? ""
  );
  const [salaryMax, setSalaryMax] = useState(
    profile.salary_max?.toString() ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function addRole() {
    const role = roleInput.trim();
    if (role && !targetRoles.includes(role)) {
      setTargetRoles([...targetRoles, role]);
    }
    setRoleInput("");
  }

  function addLocation() {
    const loc = locationInput.trim();
    if (loc && !targetLocations.includes(loc)) {
      setTargetLocations([...targetLocations, loc]);
    }
    setLocationInput("");
  }

  async function handleSave() {
    setSaving(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target_roles: targetRoles,
        target_locations: targetLocations,
        remote_preference: remotePref,
        salary_min: salaryMin ? parseInt(salaryMin, 10) : null,
        salary_max: salaryMax ? parseInt(salaryMax, 10) : null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      onSaved();
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Job Preferences</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Target Roles */}
        <div className="space-y-2">
          <Label>Target Roles</Label>
          <div className="flex gap-2">
            <Input
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value)}
              placeholder="e.g. Senior Frontend Engineer"
              onKeyDown={(e) => e.key === "Enter" && addRole()}
            />
            <Button variant="outline" size="sm" onClick={addRole}>
              <Plus className="size-3.5" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {targetRoles.map((role) => (
              <Badge key={role} variant="secondary" className="gap-1">
                {role}
                <button
                  onClick={() =>
                    setTargetRoles(targetRoles.filter((r) => r !== role))
                  }
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        </div>

        {/* Target Locations */}
        <div className="space-y-2">
          <Label>Target Locations</Label>
          <div className="flex gap-2">
            <Input
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              placeholder="e.g. San Francisco, CA"
              onKeyDown={(e) => e.key === "Enter" && addLocation()}
            />
            <Button variant="outline" size="sm" onClick={addLocation}>
              <Plus className="size-3.5" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {targetLocations.map((loc) => (
              <Badge key={loc} variant="secondary" className="gap-1">
                {loc}
                <button
                  onClick={() =>
                    setTargetLocations(
                      targetLocations.filter((l) => l !== loc)
                    )
                  }
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        </div>

        {/* Remote Preference */}
        <div className="space-y-2">
          <Label>Remote Preference</Label>
          <Select value={remotePref} onValueChange={(v) => setRemotePref(v ?? "any")}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any</SelectItem>
              <SelectItem value="remote">Remote Only</SelectItem>
              <SelectItem value="hybrid">Hybrid</SelectItem>
              <SelectItem value="onsite">On-site</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Salary Range */}
        <div className="space-y-2">
          <Label>Salary Range (USD)</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              value={salaryMin}
              onChange={(e) => setSalaryMin(e.target.value)}
              placeholder="Min"
              className="w-32"
            />
            <span className="text-muted-foreground">to</span>
            <Input
              type="number"
              value={salaryMax}
              onChange={(e) => setSalaryMax(e.target.value)}
              placeholder="Max"
              className="w-32"
            />
          </div>
        </div>

        <Button onClick={handleSave} disabled={saving} className="gap-1.5">
          {saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : saved ? (
            <Check className="size-4" />
          ) : (
            <Save className="size-4" />
          )}
          {saved ? "Saved!" : "Save Preferences"}
        </Button>
      </CardContent>
    </Card>
  );
}
