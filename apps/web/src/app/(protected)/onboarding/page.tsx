"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ParsedResume, RemotePreference } from "@jobapplyai/shared";
import { Upload, X, Check, Loader2 } from "lucide-react";

const STEPS = ["Basic Info", "Job Preferences", "Resume Upload", "Skills Review"];

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  // Step 1: Basic Info
  const [fullName, setFullName] = useState("");
  const [headline, setHeadline] = useState("");
  const [targetRoles, setTargetRoles] = useState<string[]>([]);
  const [roleInput, setRoleInput] = useState("");
  const [targetLocations, setTargetLocations] = useState<string[]>([]);
  const [locationInput, setLocationInput] = useState("");
  const [remotePreference, setRemotePreference] = useState<RemotePreference>("any");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");

  // Step 3: Resume Upload
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [parsedResume, setParsedResume] = useState<ParsedResume | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [, setResumeId] = useState<string | null>(null);

  // Step 4: Skills Review
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");

  const progress = ((step + 1) / STEPS.length) * 100;

  function addTag(
    value: string,
    list: string[],
    setter: (v: string[]) => void,
    inputSetter: (v: string) => void
  ) {
    const trimmed = value.trim();
    if (trimmed && !list.includes(trimmed)) {
      setter([...list, trimmed]);
    }
    inputSetter("");
  }

  function removeTag(value: string, list: string[], setter: (v: string[]) => void) {
    setter(list.filter((t) => t !== value));
  }

  async function saveBasicInfo() {
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { error } = await supabase.from("profiles").upsert({
      id: user.id,
      full_name: fullName || null,
      target_roles: targetRoles,
      target_locations: targetLocations,
      remote_preference: remotePreference,
      salary_min: salaryMin ? parseInt(salaryMin) : null,
      salary_max: salaryMax ? parseInt(salaryMax) : null,
    });

    setSaving(false);
    if (!error) setStep(1);
  }

  async function savePreferences() {
    // Step 2 data is saved as part of profile — headline stored in raw_profile_text
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    await supabase
      .from("profiles")
      .update({ raw_profile_text: headline || null })
      .eq("id", user.id);

    setSaving(false);
    setStep(2);
  }

  const handleFileDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file?.type === "application/pdf") {
        setResumeFile(file);
        setUploadError(null);
      } else {
        setUploadError("Please upload a PDF file");
      }
    },
    []
  );

  async function uploadResume() {
    if (!resumeFile) return;
    setUploading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append("file", resumeFile);

    try {
      const res = await fetch("/api/resume/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setUploadError(data.error || "Upload failed");
        setUploading(false);
        return;
      }

      setResumeId(data.resume_id);

      if (data.parsed_data) {
        setParsedResume(data.parsed_data);
        // Pre-populate skills for review
        const allSkills = [
          ...(data.parsed_data.skills || []),
          ...(data.parsed_data.experience || []).flatMap(
            (e: { skills_used?: string[] }) => e.skills_used || []
          ),
        ];
        setSkills(Array.from(new Set(allSkills)).filter(Boolean));
      }

      setUploading(false);
      setStep(3);
    } catch {
      setUploadError("Network error. Please try again.");
      setUploading(false);
    }
  }

  async function finishOnboarding() {
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    // Sync final skills list
    // Delete existing skills and re-insert to match user's edits
    await supabase.from("user_skills").delete().eq("user_id", user.id);

    if (skills.length > 0) {
      const skillRows = skills.map((skill) => ({
        user_id: user.id,
        skill_name: skill,
      }));
      await supabase.from("user_skills").upsert(skillRows, {
        onConflict: "user_id,skill_name",
      });
    }

    setSaving(false);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-8">
      <div className="w-full max-w-lg space-y-6">
        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>
              Step {step + 1} of {STEPS.length}
            </span>
            <span>{STEPS[step]}</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        {/* Step 1: Basic Info */}
        {step === 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>
                Tell us about yourself and what you&apos;re looking for
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="headline">Professional headline</Label>
                <Input
                  id="headline"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Senior Software Engineer"
                />
              </div>

              <div className="space-y-2">
                <Label>Target roles</Label>
                <div className="flex gap-2">
                  <Input
                    value={roleInput}
                    onChange={(e) => setRoleInput(e.target.value)}
                    placeholder="e.g. Frontend Engineer"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag(roleInput, targetRoles, setTargetRoles, setRoleInput);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      addTag(roleInput, targetRoles, setTargetRoles, setRoleInput)
                    }
                  >
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {targetRoles.map((role) => (
                    <Badge key={role} variant="secondary" className="gap-1">
                      {role}
                      <button
                        type="button"
                        onClick={() => removeTag(role, targetRoles, setTargetRoles)}
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Target locations</Label>
                <div className="flex gap-2">
                  <Input
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    placeholder="e.g. San Francisco"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag(
                          locationInput,
                          targetLocations,
                          setTargetLocations,
                          setLocationInput
                        );
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      addTag(
                        locationInput,
                        targetLocations,
                        setTargetLocations,
                        setLocationInput
                      )
                    }
                  >
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {targetLocations.map((loc) => (
                    <Badge key={loc} variant="secondary" className="gap-1">
                      {loc}
                      <button
                        type="button"
                        onClick={() =>
                          removeTag(loc, targetLocations, setTargetLocations)
                        }
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Remote preference</Label>
                <Select
                  value={remotePreference}
                  onValueChange={(v) => setRemotePreference(v as RemotePreference)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any (no preference)</SelectItem>
                    <SelectItem value="remote_only">Remote only</SelectItem>
                    <SelectItem value="hybrid_ok">Hybrid OK</SelectItem>
                    <SelectItem value="onsite_ok">On-site OK</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="salaryMin">Min salary (USD)</Label>
                  <Input
                    id="salaryMin"
                    type="number"
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(e.target.value)}
                    placeholder="80000"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="salaryMax">Max salary (USD)</Label>
                  <Input
                    id="salaryMax"
                    type="number"
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(e.target.value)}
                    placeholder="150000"
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button onClick={saveBasicInfo} disabled={!fullName || saving} className="w-full">
                {saving ? "Saving..." : "Continue"}
              </Button>
            </CardFooter>
          </Card>
        )}

        {/* Step 2: Job Preferences */}
        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Job Preferences</CardTitle>
              <CardDescription>
                Help us understand what kind of opportunities you&apos;re interested in
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="headline2">
                  Professional summary or headline
                </Label>
                <textarea
                  id="headline2"
                  className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Brief summary of your professional background and what you're looking for..."
                />
              </div>

              <div className="rounded-md bg-muted/50 p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">Your current preferences:</p>
                <ul className="mt-2 space-y-1">
                  <li>
                    <strong>Roles:</strong>{" "}
                    {targetRoles.length > 0 ? targetRoles.join(", ") : "Not set"}
                  </li>
                  <li>
                    <strong>Locations:</strong>{" "}
                    {targetLocations.length > 0 ? targetLocations.join(", ") : "Not set"}
                  </li>
                  <li>
                    <strong>Remote:</strong> {remotePreference.replace("_", " ")}
                  </li>
                  <li>
                    <strong>Salary:</strong>{" "}
                    {salaryMin || salaryMax
                      ? `$${salaryMin || "?"} — $${salaryMax || "?"}`
                      : "Not set"}
                  </li>
                </ul>
              </div>
            </CardContent>
            <CardFooter className="gap-3">
              <Button variant="outline" onClick={() => setStep(0)} className="flex-1">
                Back
              </Button>
              <Button onClick={savePreferences} disabled={saving} className="flex-1">
                {saving ? "Saving..." : "Continue"}
              </Button>
            </CardFooter>
          </Card>
        )}

        {/* Step 3: Resume Upload */}
        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Upload Your Resume</CardTitle>
              <CardDescription>
                We&apos;ll use AI to extract your skills and experience automatically
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!resumeFile ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleFileDrop}
                  className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted/30 px-6 py-12 text-center transition-colors hover:border-muted-foreground/50"
                >
                  <Upload className="mb-3 size-10 text-muted-foreground" />
                  <p className="text-sm font-medium">
                    Drag and drop your resume here
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    PDF only, max 5MB
                  </p>
                  <div className="mt-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        document.getElementById("resume-input")?.click()
                      }
                    >
                      Browse files
                    </Button>
                    <input
                      id="resume-input"
                      type="file"
                      accept=".pdf,application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setResumeFile(file);
                          setUploadError(null);
                        }
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Check className="size-5 text-green-600" />
                    <div>
                      <p className="text-sm font-medium">{resumeFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(resumeFile.size / 1024).toFixed(0)} KB
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setResumeFile(null);
                      setParsedResume(null);
                    }}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              )}

              {uploadError && (
                <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {uploadError}
                </div>
              )}
            </CardContent>
            <CardFooter className="gap-3">
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                Back
              </Button>
              <Button
                onClick={uploadResume}
                disabled={!resumeFile || uploading}
                className="flex-1"
              >
                {uploading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Parsing...
                  </>
                ) : (
                  "Upload & Parse"
                )}
              </Button>
            </CardFooter>
          </Card>
        )}

        {/* Step 4: Skills Review */}
        {step === 3 && (
          <Card>
            <CardHeader>
              <CardTitle>Review Your Skills</CardTitle>
              <CardDescription>
                {parsedResume
                  ? "We extracted these skills from your resume. Add or remove as needed."
                  : "Add your skills manually"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {parsedResume && (
                <div className="space-y-2 rounded-md bg-muted/50 p-4 text-sm">
                  <p className="font-medium text-foreground">
                    Parsed from resume:
                  </p>
                  <p>
                    <strong>Name:</strong> {parsedResume.full_name}
                  </p>
                  <p>
                    <strong>Experience:</strong>{" "}
                    {parsedResume.experience?.length || 0} positions
                  </p>
                  <p>
                    <strong>Education:</strong>{" "}
                    {parsedResume.education?.length || 0} entries
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label>Skills</Label>
                <div className="flex gap-2">
                  <Input
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    placeholder="e.g. TypeScript"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag(skillInput, skills, setSkills, setSkillInput);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      addTag(skillInput, skills, setSkills, setSkillInput)
                    }
                  >
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {skills.map((skill) => (
                    <Badge key={skill} variant="secondary" className="gap-1">
                      {skill}
                      <button
                        type="button"
                        onClick={() => removeTag(skill, skills, setSkills)}
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
                {skills.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No skills added yet. Type a skill and press Enter.
                  </p>
                )}
              </div>
            </CardContent>
            <CardFooter className="gap-3">
              <Button variant="outline" onClick={() => setStep(2)} className="flex-1">
                Back
              </Button>
              <Button
                onClick={finishOnboarding}
                disabled={saving}
                className="flex-1"
              >
                {saving ? "Saving..." : "Complete Setup"}
              </Button>
            </CardFooter>
          </Card>
        )}
      </div>
    </div>
  );
}
