import { useState } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/RichTextEditor";
import { PROGRAM_LIST, type ProgramId } from "@shared/programs";
import { MODULE_HOMEWORK_TITLE, homeworkPromptFromHtml } from "@shared/moduleHomework";
import { ProgramFilesForms } from "@/components/admin/ProgramFilesForms";
import { ModuleAudienceDialog } from "@/components/admin/ModuleAudienceDialog";

const gold = "oklch(0.72 0.12 75)";
const muted = "oklch(0.52 0.015 50)";
const line = "oklch(0.90 0.015 80)";

function ModuleStatusBadge({ published }: { published: boolean }) {
  return (
    <span
      className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide"
      style={{
        background: published ? "oklch(0.92 0.04 148)" : "oklch(0.93 0.06 75)",
        color: published ? "oklch(0.38 0.10 148)" : "oklch(0.45 0.12 65)",
      }}
    >
      {published ? "Published" : "Draft"}
    </span>
  );
}

export default function ProgramBuilderTab({ program: lockedProgram }: { program?: ProgramId } = {}) {
  const [picked, setPicked] = useState<ProgramId>(lockedProgram ?? "reclaim");
  const program = lockedProgram ?? picked;
  const { data: modules, refetch: refetchModules } = trpc.reclaimHub.adminListModules.useQuery({ program });
  const { data: submissions, refetch: refetchSubmissions } = trpc.reclaimHub.adminListSubmissions.useQuery();
  
  const createModule = trpc.reclaimHub.adminCreateModule.useMutation({
    onSuccess: () => { toast.success("Module created!"); refetchModules(); setEditingModule(null); },
    onError: (e) => toast.error(e.message),
  });

  const updateModule = trpc.reclaimHub.adminUpdateModule.useMutation({
    onSuccess: () => { toast.success("Module updated!"); refetchModules(); setEditingModule(null); },
    onError: (e) => toast.error(e.message),
  });

  const deleteModule = trpc.reclaimHub.adminDeleteModule.useMutation({
    onSuccess: () => { toast.success("Module deleted!"); refetchModules(); },
    onError: (e) => toast.error(e.message),
  });

  const uploadFile = trpc.reclaimHub.adminUploadFile.useMutation({
    onSuccess: (res) => { 
      toast.success("File uploaded successfully!");
      setEditingModule({ ...editingModule, pdfUrl: res.url });
    },
    onError: (e) => toast.error("Upload failed: " + e.message),
  });

  const updateFeedback = trpc.reclaimHub.adminUpdateFeedback.useMutation({
    onSuccess: (result) => {
      toast.success(result.emailSent ? "Feedback saved and emailed." : "Feedback saved. The email did not go out.");
      refetchSubmissions();
    },
    onError: (e) => toast.error(e.message),
  });

  const [view, setView] = useState<"modules" | "submissions">("modules");
  const [editingModule, setEditingModule] = useState<any | null>(null);
  const [audience, setAudience] = useState<{ moduleId: number; mode: "publish" | "unlock" } | null>(null);

  const unpublishModule = trpc.reclaimHub.adminUpdateModule.useMutation({
    onSuccess: (_result, vars) => {
      toast.success("Module unpublished.");
      refetchModules();
      setEditingModule((current: { id?: number } | null) =>
        current && current.id === vars.id ? { ...current, isPublished: false } : current,
      );
    },
    onError: (e) => toast.error(e.message),
  });

  function askUnpublish(mod: { id: number; title?: string }) {
    const name = mod.title?.trim() || "this module";
    if (confirm(`Unpublish "${name}"? Clients will not see it until you publish it again. Unlocks stay in place.`)) {
      unpublishModule.mutate({ id: mod.id, isPublished: false });
    }
  }
  
  // Feedback state
  const [feedbackText, setFeedbackText] = useState<Record<number, string>>({});

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="font-bold text-2xl" style={{ fontFamily: "'Cormorant Garamond', serif", color: "oklch(0.20 0.015 50)" }}>
            {lockedProgram ? `${PROGRAM_LIST.find((item) => item.id === program)?.label ?? "Program"} content` : "Program content"}
          </h2>
          {!lockedProgram && (
          <div className="flex flex-wrap gap-2 mt-3">
            {PROGRAM_LIST.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { setPicked(item.id); setEditingModule(null); }}
                className="px-3 py-1.5 rounded-full text-xs font-bold"
                style={{
                  background: program === item.id ? "oklch(0.72 0.12 75)" : "transparent",
                  color: program === item.id ? "white" : "oklch(0.42 0.015 50)",
                  border: "1px solid oklch(0.72 0.12 75)",
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          )}
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline"
            onClick={() => setView("modules")}
            style={{ 
              background: view === "modules" ? "oklch(0.72 0.12 75)" : "transparent",
              borderColor: "oklch(0.72 0.12 75)",
              color: view === "modules" ? "oklch(0.96 0.025 50)" : "oklch(0.72 0.12 75)" 
            }}
          >
            Modules
          </Button>
          <Button 
            variant="outline"
            onClick={() => setView("submissions")}
            style={{ 
              background: view === "submissions" ? "oklch(0.72 0.12 75)" : "transparent",
              borderColor: "oklch(0.72 0.12 75)",
              color: view === "submissions" ? "oklch(0.96 0.025 50)" : "oklch(0.72 0.12 75)" 
            }}
          >
            Submissions
          </Button>
        </div>
      </div>

      {view === "modules" && (
        <div className="space-y-6">
          {!editingModule ? (
            <>
              <div className="flex justify-end">
                <Button 
                  onClick={() => setEditingModule({ program, title: "", description: "", content: "", videoUrl: "", pdfUrl: "", order: (modules?.length || 0) + 1, isPublished: false })}
                  style={{ background: "oklch(0.72 0.12 75)", color: "oklch(1 0 0)" }}
                  className="rounded-full font-bold"
                >
                  <Plus size={16} className="mr-2" /> Add Module
                </Button>
              </div>
              <div className="space-y-4">
                {(modules || []).map(mod => (
                  <div key={mod.id} className="p-5 rounded-xl flex flex-wrap items-center justify-between gap-3" style={{ background: "oklch(1 0 0)" }}>
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm" style={{ background: "oklch(0.985 0.008 80)", color: "oklch(0.72 0.12 75)" }}>
                        {mod.order}
                      </div>
                      <div>
                        <h3 className="font-semibold" style={{ color: "oklch(0.20 0.015 50)" }}>{mod.title}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <ModuleStatusBadge published={mod.isPublished} />
                          <span className="text-xs" style={{ color: "oklch(0.52 0.015 50)" }}>
                            {mod.videoUrl ? "Video Included" : "Text Only"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {mod.isPublished ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setAudience({ moduleId: mod.id, mode: "unlock" })}
                            style={{ borderColor: gold, color: gold }}
                          >
                            Unlock for people...
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => askUnpublish(mod)}
                            disabled={unpublishModule.isPending}
                            style={{ borderColor: line, color: muted }}
                          >
                            Unpublish
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setAudience({ moduleId: mod.id, mode: "publish" })}
                          className="rounded-full font-bold"
                          style={{ background: gold, color: "white" }}
                        >
                          Publish
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => setEditingModule(mod)} style={{ color: "oklch(0.72 0.12 75)" }}>
                        <Edit2 size={16} />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => { if(confirm("Delete this module?")) deleteModule.mutate({ id: mod.id }) }} style={{ color: "oklch(0.52 0.015 50)" }}>
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                ))}
                {modules?.length === 0 && <p className="text-sm" style={{ color: "oklch(0.52 0.015 50)" }}>No modules created yet.</p>}
              </div>
              <ProgramFilesForms program={program} />
            </>
          ) : (
            <div className="p-6 rounded-xl space-y-4" style={{ background: "oklch(1 0 0)" }}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="font-bold text-xl" style={{ color: "oklch(0.20 0.015 50)" }}>{editingModule.id ? "Edit Module" : "New Module"}</h3>
                <ModuleStatusBadge published={!!editingModule.id && !!editingModule.isPublished} />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label style={{ color: "oklch(0.42 0.015 50)" }}>Title</Label>
                  <Input 
                    value={editingModule.title} 
                    onChange={e => setEditingModule({...editingModule, title: e.target.value})} 
                    style={{ background: "oklch(0.96 0.025 50)", borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.20 0.015 50)" }}
                  />
                </div>
                <div>
                  <Label style={{ color: "oklch(0.42 0.015 50)" }}>Order</Label>
                  <Input 
                    type="number" 
                    value={editingModule.order} 
                    onChange={e => setEditingModule({...editingModule, order: parseInt(e.target.value)})} 
                    style={{ background: "oklch(0.96 0.025 50)", borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.20 0.015 50)" }}
                  />
                </div>
              </div>

              <div>
                <Label style={{ color: "oklch(0.42 0.015 50)" }}>Description (Short intro)</Label>
                <Textarea 
                  value={editingModule.description || ""} 
                  onChange={e => setEditingModule({...editingModule, description: e.target.value})} 
                  style={{ background: "oklch(0.96 0.025 50)", borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.20 0.015 50)" }}
                />
              </div>

              <div>
                <Label style={{ color: "oklch(0.42 0.015 50)" }}>Video URL (YouTube/Vimeo embed URL)</Label>
                <Input 
                  value={editingModule.videoUrl || ""} 
                  onChange={e => setEditingModule({...editingModule, videoUrl: e.target.value})} 
                  placeholder="https://www.youtube.com/embed/..."
                  style={{ background: "oklch(0.96 0.025 50)", borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.20 0.015 50)" }}
                />
              </div>
              
              <div>
                <Label style={{ color: "oklch(0.42 0.015 50)" }}>Content (Rich text/HTML)</Label>
                <div className="mt-2" style={{ border: "1px solid oklch(0.90 0.015 80)", borderRadius: "0.5rem", overflow: "hidden" }}>
                  <RichTextEditor 
                    value={editingModule.content || ""} 
                    onChange={html => setEditingModule({...editingModule, content: html})}
                  />
                </div>
              </div>

              <div>
                <Label style={{ color: "oklch(0.42 0.015 50)" }}>PDF Download URL (Optional)</Label>
                <div className="flex items-center gap-2 mt-2">
                  <Input 
                    value={editingModule.pdfUrl || ""} 
                    onChange={e => setEditingModule({...editingModule, pdfUrl: e.target.value})} 
                    style={{ background: "oklch(0.96 0.025 50)", borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.20 0.015 50)", flex: 1 }}
                    placeholder="https://..."
                  />
                  <div className="flex-shrink-0">
                    <input 
                      type="file" 
                      id="pdfUpload" 
                      className="hidden" 
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          const base64Data = (reader.result as string).split(',')[1];
                          uploadFile.mutate({
                            fileName: file.name,
                            mimeType: file.type,
                            base64Data,
                          });
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                    <label 
                      htmlFor="pdfUpload"
                      className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium cursor-pointer transition-opacity ${uploadFile.isPending ? "opacity-50" : "hover:opacity-90"}`}
                      style={{ background: "oklch(0.985 0.008 80)", color: "oklch(0.20 0.015 50)", border: "1px solid oklch(0.90 0.015 80)" }}
                    >
                      {uploadFile.isPending ? "Uploading..." : "Upload File"}
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 mt-4 p-4 rounded-lg" style={{ background: "oklch(0.985 0.008 80)", border: `1px solid ${line}` }}>
                <p className="text-xs max-w-md" style={{ color: muted }}>
                  {editingModule.id
                    ? editingModule.isPublished
                      ? "Clients can open this once it is unlocked for them."
                      : "Drafts stay hidden. Publish it and choose who should get it."
                    : "Save this module first. Then publish it and choose who should get it."}
                </p>
                {editingModule.id && (
                  <div className="flex flex-wrap gap-2">
                    {editingModule.isPublished ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setAudience({ moduleId: editingModule.id, mode: "unlock" })}
                          style={{ borderColor: gold, color: gold }}
                        >
                          Unlock for people...
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => askUnpublish(editingModule)}
                          disabled={unpublishModule.isPending}
                          style={{ borderColor: line, color: muted }}
                        >
                          Unpublish
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        onClick={() => setAudience({ moduleId: editingModule.id, mode: "publish" })}
                        className="rounded-full font-bold"
                        style={{ background: gold, color: "white" }}
                      >
                        Publish
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {editingModule.id && (
                <div className="mt-8 pt-6 border-t" style={{ borderColor: "oklch(0.90 0.015 80)" }}>
                  <ModuleAssignmentsEditor moduleId={editingModule.id} content={editingModule.content || ""} />
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 mt-4 border-t" style={{ borderColor: "oklch(0.90 0.015 80)" }}>
                <Button variant="outline" onClick={() => setEditingModule(null)} style={{ borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.42 0.015 50)" }}>Cancel</Button>
                <Button 
                  onClick={() => {
                    const fields = { ...editingModule };
                    delete fields.isPublished;
                    if (editingModule.id) {
                      updateModule.mutate({ ...fields, program: fields.program || program });
                    } else {
                      createModule.mutate({ ...fields, program, isPublished: false });
                    }
                  }}
                  disabled={createModule.isPending || updateModule.isPending}
                  style={{ background: "oklch(0.72 0.12 75)", color: "oklch(1 0 0)" }}
                >
                  Save Module
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {view === "submissions" && (
        <div className="space-y-4">
          {(submissions || []).filter((item: { module: { program?: string } }) => !item.module.program || item.module.program === program).map((item: any) => (
            <div key={item.submission.id} className="p-5 rounded-xl" style={{ background: "oklch(1 0 0)" }}>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-bold" style={{ color: "oklch(0.20 0.015 50)" }}>Module {item.module.order}: {item.module.title}</h3>
                  <p className="text-xs mt-1" style={{ color: "oklch(0.52 0.015 50)" }}>
                    Submitted on {new Date(item.submission.submittedAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="px-3 py-1 rounded-full text-xs font-bold" style={{ background: item.submission.feedback ? "oklch(0.92 0.04 148)" : "oklch(0.35 0.08 20)", color: item.submission.feedback ? "oklch(0.38 0.10 148)" : "oklch(0.90 0.02 20)" }}>
                  {item.submission.feedback ? "Reviewed" : "Needs Review"}
                </div>
              </div>
              
              <div className="p-4 rounded-lg mb-4" style={{ background: "oklch(0.96 0.025 50)" }}>
                <p className="text-sm font-semibold mb-2" style={{ color: "oklch(0.72 0.12 75)" }}>Client Answer:</p>
                <p className="text-sm whitespace-pre-wrap" style={{ color: "oklch(0.20 0.015 50)" }}>
                  {item.submission.answer || (item.submission.fileUrl ? "(File only — no text answer)" : "—")}
                </p>
                {item.submission.fileUrl && (
                  <a
                    href={item.submission.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 mt-3 text-sm font-bold underline"
                    style={{ color: "oklch(0.45 0.10 148)" }}
                  >
                    Open uploaded file / worksheet →
                  </a>
                )}
              </div>

              <div>
                <Label style={{ color: "oklch(0.42 0.015 50)" }}>Your Feedback</Label>
                <Textarea 
                  placeholder="Leave encouraging feedback or notes for the client..."
                  value={feedbackText[item.submission.id] !== undefined ? feedbackText[item.submission.id] : (item.submission.feedback || "")}
                  onChange={e => setFeedbackText({...feedbackText, [item.submission.id]: e.target.value})}
                  className="mt-2"
                  style={{ background: "oklch(0.96 0.025 50)", borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.20 0.015 50)" }}
                />
                <div className="mt-3 flex justify-end">
                  <Button 
                    size="sm"
                    onClick={() => updateFeedback.mutate({ submissionId: item.submission.id, feedback: feedbackText[item.submission.id] || "" })}
                    disabled={updateFeedback.isPending}
                    style={{ background: "oklch(0.72 0.12 75)", color: "oklch(1 0 0)" }}
                  >
                    Save & Send Feedback
                  </Button>
                </div>
              </div>
            </div>
          ))}
          {submissions?.length === 0 && <p className="text-sm" style={{ color: "oklch(0.52 0.015 50)" }}>No assignment submissions yet.</p>}
        </div>
      )}

      <ModuleAudienceDialog
        moduleId={audience?.moduleId ?? null}
        mode={audience?.mode ?? "publish"}
        open={audience != null}
        onOpenChange={(open) => {
          if (!open) setAudience(null);
        }}
        onDone={(result) => {
          refetchModules();
          setEditingModule((current: { id?: number } | null) =>
            current && current.id === result.moduleId ? { ...current, isPublished: result.isPublished } : current,
          );
          setAudience(null);
        }}
      />
    </div>
  );
}

function ModuleAssignmentsEditor({ moduleId, content }: { moduleId: number; content: string }) {
  const { data: assignments, refetch } = trpc.reclaimHub.adminListAssignments.useQuery({ moduleId });
  const prompt = homeworkPromptFromHtml(content);
  const homework = (assignments || []).find((assignment) => assignment.title === MODULE_HOMEWORK_TITLE);
  const answerBoxOn = homework ? homework.publishStatus !== "draft" : false;
  const setAnswerBox = trpc.reclaimHub.adminSetHomeworkAnswerBox.useMutation({
    onSuccess: (result) => {
      toast.success(result.enabled ? "Clients can type an answer." : "Answer box hidden.");
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const [adding, setAdding] = useState(false);
  const [newQuestion, setNewQuestion] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editQuestion, setEditQuestion] = useState("");

  const createAssignment = trpc.reclaimHub.adminCreateAssignment.useMutation({
    onSuccess: () => { toast.success("Task added!"); refetch(); setAdding(false); setNewQuestion(""); },
    onError: (e) => toast.error(e.message),
  });

  const updateAssignment = trpc.reclaimHub.adminUpdateAssignment.useMutation({
    onSuccess: () => { toast.success("Task updated!"); refetch(); setEditingId(null); },
    onError: (e) => toast.error(e.message),
  });

  const deleteAssignment = trpc.reclaimHub.adminDeleteAssignment.useMutation({
    onSuccess: () => { toast.success("Task deleted!"); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div>
      <div className="p-4 rounded-lg mb-4" style={{ background: "oklch(0.985 0.008 80)", border: "1px solid oklch(0.90 0.015 80)" }}>
        <label className="flex items-start gap-2" style={{ color: "oklch(0.20 0.015 50)" }}>
          <input
            type="checkbox"
            className="mt-1"
            checked={answerBoxOn}
            disabled={setAnswerBox.isPending}
            onChange={(e) => setAnswerBox.mutate({ moduleId, enabled: e.target.checked })}
          />
          <span>
            <span className="font-bold text-sm">Add a typed answer box</span>
            <span className="block text-xs mt-1" style={{ color: "oklch(0.42 0.015 50)" }}>
              {prompt
                ? `Homework asks: “${prompt}” Clients get a text box. Answers show in Submissions.`
                : "Add a Homework heading that asks them to write, journal, or reflect, save the module, then turn this on."}
            </span>
          </span>
        </label>
        <p className="text-xs mt-3" style={{ color: "oklch(0.52 0.015 50)" }}>
          More questions: Add Task below. Choices, a table, or several blanks: open Form on that task.
        </p>
      </div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-lg" style={{ color: "oklch(0.20 0.015 50)" }}>Tasks & Assignments</h3>
        <Button 
          size="sm" 
          onClick={() => setAdding(!adding)}
          style={{ background: "oklch(0.985 0.008 80)", color: "oklch(0.20 0.015 50)" }}
        >
          <Plus size={14} className="mr-1" /> Add Task
        </Button>
      </div>

      {adding && (
        <div className="p-4 rounded-lg mb-4" style={{ background: "oklch(0.96 0.025 50)", border: "1px solid oklch(0.90 0.015 80)" }}>
          <Label style={{ color: "oklch(0.42 0.015 50)" }}>Task Prompt / Question</Label>
          <Textarea 
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="e.g. What are your biggest triggers for food noise?"
            className="mt-2 mb-3"
            style={{ background: "oklch(0.985 0.008 80)", borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.20 0.015 50)" }}
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setAdding(false)} style={{ borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.42 0.015 50)" }}>Cancel</Button>
            <Button 
              size="sm" 
              onClick={() => createAssignment.mutate({ moduleId, question: newQuestion, order: (assignments?.length || 0) + 1 })}
              disabled={!newQuestion || createAssignment.isPending}
              style={{ background: "oklch(0.72 0.12 75)", color: "oklch(1 0 0)" }}
            >
              Save Task
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {(assignments || []).map((assignment, index) => (
          <div key={assignment.id} className="p-4 rounded-lg flex flex-col gap-3" style={{ background: "oklch(0.96 0.025 50)", border: "1px solid oklch(0.90 0.015 80)" }}>
            {editingId === assignment.id ? (
              <>
                <Textarea 
                  value={editQuestion}
                  onChange={(e) => setEditQuestion(e.target.value)}
                  className="mb-2"
                  style={{ background: "oklch(0.985 0.008 80)", borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.20 0.015 50)" }}
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingId(null)} style={{ borderColor: "oklch(0.90 0.015 80)", color: "oklch(0.42 0.015 50)" }}>Cancel</Button>
                  <Button 
                    size="sm" 
                    onClick={() => updateAssignment.mutate({ id: assignment.id, question: editQuestion })}
                    disabled={!editQuestion || updateAssignment.isPending}
                    style={{ background: "oklch(0.72 0.12 75)", color: "oklch(1 0 0)" }}
                  >
                    Save
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5" style={{ background: "oklch(0.985 0.008 80)", color: "oklch(0.72 0.12 75)" }}>
                    {index + 1}
                  </div>
                  <p className="text-sm" style={{ color: "oklch(0.20 0.015 50)" }}>{assignment.question}</p>
                </div>
                <div className="flex items-center gap-1">
                  <Link href={`/admin/forms/${assignment.id}`} className="text-xs font-bold px-2" style={{ color: "oklch(0.45 0.10 148)" }}>
                    Form
                  </Link>
                  <Button variant="ghost" size="icon" onClick={() => { setEditingId(assignment.id); setEditQuestion(assignment.question); }} style={{ color: "oklch(0.72 0.12 75)" }}>
                    <Edit2 size={14} />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => { if(confirm("Delete task?")) deleteAssignment.mutate({ id: assignment.id }); }} style={{ color: "oklch(0.52 0.015 50)" }}>
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
        {assignments?.length === 0 && !adding && <p className="text-sm" style={{ color: "oklch(0.52 0.015 50)" }}>No tasks for this module yet.</p>}
      </div>
    </div>
  );
}

