import { auth } from "../firebase";
import { Link } from "react-router-dom";
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import { jsPDF } from "jspdf";
import mammoth from "mammoth";
import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { createWorker } from "tesseract.js";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

import { useState, useEffect } from "react";
import type { JSONContent } from "@tiptap/react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  RefreshCw,
  Expand,
  FileText,
  CheckCircle,
  MessageSquare,
  Languages,
  Copy,
  ArrowRight,
  Download,
  RotateCcw,
  Camera
} from "lucide-react";

import { ToneSelector } from "@/react-app/components/ToneSelector";
import { LanguageSelector } from "@/react-app/components/LanguageSelector";
import { ContentTypeSelector, contentTypes } from "@/react-app/components/ContentTypeSelector";
import ScanWithNoah from "@/react-app/components/ocr/ScanWithNoah";

type Tool = "rewrite" | "expand" | "summarize" | "grammar" | "tone" | "translate" | "compare";

const tools = [
  {
    id: "compare" as Tool,
    label: "Compare Documents",
    icon: FileText,
    description: "Identify additions and deletions"
  },
  { id: "rewrite" as Tool, label: "Rewrite", icon: RefreshCw, description: "Improve clarity and flow" },
  { id: "expand" as Tool, label: "Expand", icon: Expand, description: "Add more detail and depth" },
  { id: "summarize" as Tool, label: "Summarize", icon: FileText, description: "Condense to key points" },
  { id: "grammar" as Tool, label: "Fix Grammar", icon: CheckCircle, description: "Correct errors" },
  { id: "tone" as Tool, label: "Change Tone", icon: MessageSquare, description: "Adjust voice and style" },
  { id: "translate" as Tool, label: "Translate", icon: Languages, description: "Convert to another language" },
];

const tones = ["Professional", "Casual", "Formal", "Friendly", "Persuasive", "Academic"];
const languages = ["Spanish", "French", "German", "Italian", "Portuguese", "Japanese", "Chinese", "Korean"];

export default function WritingTools() {
  const [selectedTool, setSelectedTool] = useState<Tool>("rewrite");
  const [inputText, setInputText] = useState("");
  const [revisedText, setRevisedText] = useState("");
  const [instructions, setInstructions] = useState("");
  const [outputText, setPlainOutput] = useState("");
  const [outputRich, setOutputRich] = useState<JSONContent | null>(null);

  const setOutputText = (text: string) => {
    setPlainOutput(text);
    setOutputRich(null);
  };
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedTone, setSelectedTone] = useState(tones[0]);
  const [selectedLanguage, setSelectedLanguage] = useState(languages[0]);
  const [selectedContentType, setSelectedContentType] = useState(contentTypes[0].id);
  const [copied, setCopied] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [fileError, setFileError] = useState("");


  const [autoSave, setAutoSave] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  type DraftVersion = {
    id: number;
    input: string;
    output: string;
    rich?: JSONContent | null;
  };

  const [versions, setVersions] = useState<DraftVersion[]>([]);

  const draftKey = "ai-writer-local-draft-v1";
  const historyKey = "ai-writer-local-history-v1";

  const restoreDraft = () => {
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) || "null");
      if (draft) {
        setInputText(draft.input || "");
        setPlainOutput(draft.output || "");
        setOutputRich(draft.rich || null);
        setSaveStatus("Draft restored");
      }
    } catch {
      setSaveStatus("Unable to restore draft");
    }
  };

  useEffect(() => {
    if (!autoSave) return;

    const timer = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({
          input: inputText,
          output: outputText,
          rich: outputRich,
          updated: Date.now()
        }));
        setSaveStatus("Saved locally");
      } catch {
        setSaveStatus("Unable to save draft");
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [inputText, outputText, outputRich, autoSave]);

  const saveVersion = () => {
    if (!inputText.trim() && !outputText.trim()) return;
    try {
      const previous: DraftVersion[] = JSON.parse(
        localStorage.getItem(historyKey) || "[]"
      );
      const next = [{
        id: Date.now(),
        input: inputText,
        output: outputText,
        rich: outputRich
      }, ...previous].slice(0, 30);

      localStorage.setItem(historyKey, JSON.stringify(next));
      setVersions(next);
      setSaveStatus("Version saved");
    } catch {
      setSaveStatus("Unable to save version");
    }
  };

  const openHistory = () => {
    try {
      setVersions(JSON.parse(
        localStorage.getItem(historyKey) || "[]"
      ));
      setHistoryOpen(!historyOpen);
    } catch {
      setSaveStatus("Unable to load history");
    }
  };

  const clearSavedDrafts = () => {
    if (!window.confirm("Delete locally saved drafts and versions?")) return;
    setAutoSave(false);
    localStorage.removeItem(draftKey);
    localStorage.removeItem(historyKey);
    setVersions([]);
    setSaveStatus("Local history cleared");
  };


  const editor = useEditor({
    extensions: [StarterKit],
    shouldRerenderOnTransaction: true,
    content: "",
    editorProps: {
      attributes: {
        class: "min-h-full outline-none text-foreground break-words [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-semibold [&_p]:mb-2 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 [&_blockquote]:border-l-4 [&_blockquote]:pl-4"
      }
    },
    onUpdate: ({ editor }) => {
      setPlainOutput(editor.getText({ blockSeparator: "\n" }));
      setOutputRich(editor.getJSON());
    }
  });

  useEffect(() => {
    if (!editor) return;

    const content: JSONContent = outputRich || {
      type: "doc",
      content: outputText.split("\n").map(line => ({
        type: "paragraph",
        content: line ? [{ type: "text", text: line }] : []
      }))
    };

    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(content)) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [editor, outputText, outputRich]);

  const words: string[] = outputText.match(/\b[\w'-]+\b/g) || [];
  const wordCount = words.length;
  const sentenceCount = Math.max(
    1, outputText.split(/[.!?]+/).filter(x => x.trim()).length
  );

  const syllables = words.reduce<number>((total, word) => {
    const cleaned = word.toLowerCase().replace(/e$/, "");
    return total + Math.max(
      1, (cleaned.match(/[aeiouy]+/g) || []).length
    );
  }, 0);

  const readability = wordCount
    ? Math.round(Math.max(0, Math.min(100,
        206.835 - 1.015 * (wordCount / sentenceCount)
        - 84.6 * (syllables / wordCount)
      )))
    : 0;

  const passiveCount = (
    outputText.match(
      /\b(?:is|are|was|were|been|being|be)\s+\w+ed\b/gi
    ) || []
  ).length;

  const importFiles = async (files: File[], target: "source" | "revised" = "source") => {
    setImporting(true);
    setFileError("");
    if (selectedTool === "compare") {
      if (files.length > (target === "source" ? 2 : 1)) {
        setFileError("Select only an original and a revised document.");
        setImporting(false);
        return;
      }
      if (target === "source" && files.length === 2) {
        setInputText("");
        setRevisedText("");
        setOutputText("");
        setFileNames([]);
      }
    }
    for (const [index, file] of files.entries()) {
      try {
        let text = "";
        const ext = file.name.split(".").pop()?.toLowerCase();

        if (ext === "pdf") {
          const pdf = await pdfjs.getDocument({
            data: new Uint8Array(await file.arrayBuffer())
          }).promise;

          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            text += content.items.map(item =>
              "str" in item ? item.str : ""
            ).join(" ") + "\n";
          }
        } else if (ext === "docx") {
          const result = await mammoth.extractRawText({
            arrayBuffer: await file.arrayBuffer()
          });
          text = result.value;
        } else if (file.type.startsWith("image/")) {
          const worker = await createWorker("eng");
          try {
            const result = await worker.recognize(file);
            text = result.data.text;
          } finally {
            await worker.terminate();
          }
        } else if (ext === "txt" || ext === "md") {
          text = await file.text();
        } else {
          throw new Error("Unsupported file type");
        }

        if (!text.trim()) {
          throw new Error("No readable text found");
        }

        if (selectedTool === "compare") {
          if (
            target === "revised" ||
            index === 1 ||
            (files.length === 1 && inputText.trim() && !revisedText.trim())
          ) {
            setRevisedText(text);
          } else {
            setInputText(text);
            setFileNames([file.name]);
          }
        } else if (target === "revised") {
          setOutputText(text);
        } else {
          setInputText(previous =>
            [previous, text].filter(Boolean).join("\n\n")
          );
          setFileNames(previous => [...previous, file.name]);
        }
      } catch (error) {
        setFileError(previous => previous + " " + file.name + ": " +
          (error instanceof Error ? error.message : "Import failed"));
      }
    }
    setImporting(false);
  };

  const exportDocument = async (format: string) => {
    const exportText = outputText.trim() ? outputText : inputText;
    if (!exportText.trim()) return;

    if (format === "txt") {
      const blob = new Blob([exportText], {
        type: "text/plain;charset=utf-8"
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "NOAH-Document.txt";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

    const content: JSONContent[] = outputText.trim() && editor
      ? editor.getJSON().content || []
      : exportText.split("\n").map(line => ({
          type: "paragraph",
          content: line ? [{ type: "text", text: line }] : []
        }));

    if (format === "pdf") {
      const pdf = new jsPDF();
      let y = 20;

      const writeNode = (
        node: JSONContent,
        prefix = "",
        indent = 0
      ) => {
        if (node.type === "bulletList" || node.type === "orderedList") {
          node.content?.forEach((item, index) => {
            item.content?.forEach((child, i) => {
              writeNode(
                child,
                i === 0
                  ? node.type === "bulletList"
                    ? "• "
                    : `${index + (node.attrs?.start || 1)}. `
                  : "",
                indent + 5
              );
            });
          });
          return;
        }

        if (node.type === "blockquote") {
          node.content?.forEach(child =>
            writeNode(child, "", indent + 8)
          );
          return;
        }

        const size = node.type === "heading"
          ? node.attrs?.level === 1 ? 20 : 16
          : 11;

        pdf.setFontSize(size);
        const lineHeight = size * 0.45;
        const left = 20 + indent;
        let x = left;

        const nextLine = () => {
          x = left;
          y += lineHeight;
          if (y > 277) {
            pdf.addPage();
            y = 20;
          }
        };

        if (y + lineHeight > 277) {
          pdf.addPage();
          y = 20;
        }

        const writeText = (text: string, marks: string[]) => {
          const bold = marks.includes("bold") ||
            node.type === "heading";
          const italic = marks.includes("italic");

          pdf.setFont("helvetica",
            bold && italic ? "bolditalic" :
            bold ? "bold" : italic ? "italic" : "normal"
          );

          for (const token of text.split(/(\s+)/)) {
            if (!token) continue;

            const parts = pdf.getTextWidth(token) > 170 - indent
              ? pdf.splitTextToSize(token, 170 - indent)
              : [token];

            for (const part of parts) {
              const width = pdf.getTextWidth(part);

              if (x + width > 190 && x > left) nextLine();
              if (x === left && !part.trim()) continue;

              pdf.text(part, x, y);

              if (marks.includes("underline")) {
                pdf.setLineWidth(0.2);
                pdf.line(x, y + 0.7, x + width, y + 0.7);
              }

              x += width;
            }
          }
        };

        writeText(prefix, []);

        node.content?.forEach(child => {
          if (child.type === "hardBreak") {
            nextLine();
          } else {
            writeText(
              child.text || "",
              child.marks?.map(mark => mark.type) || []
            );
          }
        });

        y += lineHeight + 3;
      };

      content.forEach(node => writeNode(node));
      pdf.save("NOAH-Document.pdf");
      return;
    }

    const paragraphs: Paragraph[] = [];

    const writeWord = (
      node: JSONContent,
      prefix = "",
      indent = 0
    ) => {
      if (node.type === "bulletList" || node.type === "orderedList") {
        node.content?.forEach((item, index) => {
          item.content?.forEach((child, i) => {
            writeWord(
              child,
              i === 0
                ? node.type === "bulletList"
                  ? "• "
                  : `${index + (node.attrs?.start || 1)}. `
                : "",
              indent + 360
            );
          });
        });
        return;
      }

      if (node.type === "blockquote") {
        node.content?.forEach(child =>
          writeWord(child, "", indent + 720)
        );
        return;
      }

      const runs: TextRun[] = [];

      if (prefix) runs.push(new TextRun(prefix));

      node.content?.forEach(child => {
        if (child.type === "hardBreak") {
          runs.push(new TextRun({ break: 1 }));
          return;
        }

        const marks = child.marks?.map(mark => mark.type) || [];

        runs.push(new TextRun({
          text: child.text || "",
          bold: marks.includes("bold") || node.type === "heading",
          italics: marks.includes("italic"),
          underline: marks.includes("underline") ? {} : undefined,
          strike: marks.includes("strike")
        }));
      });

      paragraphs.push(new Paragraph({
        children: runs,
        heading: node.type === "heading"
          ? node.attrs?.level === 1
            ? HeadingLevel.HEADING_1
            : HeadingLevel.HEADING_2
          : undefined,
        indent: { left: indent },
        spacing: { after: 120 }
      }));
    };

    content.forEach(node => writeWord(node));

    const doc = new Document({
      sections: [{ children: paragraphs }]
    });

    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "NOAH-Document.docx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Load Google Fonts
  useEffect(() => {
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    return () => { document.head.removeChild(link); };
  }, []);

  const handleReset = () => {
    setRevisedText("");
    setFileNames([]);
    setFileError("");
    setInputText("");
    setOutputText("");
  };


const [comparison, setComparison] = useState<
  {kind: "same" | "added" | "removed"; text: string}[] | null
>(null);

useEffect(() => {
  setComparison(null);
}, [inputText, revisedText, selectedTool]);

const compareDocuments = () => {
  const a = inputText.trim().match(/[^\s]+[ \t]*|\r?\n|[ \t]+/g) || [];
  const b = revisedText.trim().match(/[^\s]+[ \t]*|\r?\n|[ \t]+/g) || [];

  if (!inputText.trim() || !revisedText.trim()) {
    alert("Upload both documents first.");
    return;
  }

  if (inputText.trim().split(/\s+/).length > 3000 || revisedText.trim().split(/\s+/).length > 3000) {
    alert("Comparison supports up to 3,000 words per document.");
    return;
  }

  const dp = Array.from(
    {length: a.length + 1},
    () => new Uint16Array(b.length + 1)
  );

  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const result: NonNullable<typeof comparison> = [];
  let i = 0, j = 0;

  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      result.push({kind: "same", text: a[i++]});
      j++;
    } else if (
      j < b.length &&
      (i === a.length || dp[i][j + 1] > dp[i + 1][j])
    ) {
      result.push({kind: "added", text: b[j++]});
    } else {
      result.push({kind: "removed", text: a[i++]});
    }
  }

  setComparison(result);
};

const handleProcess = async () => {
  if (selectedTool === "compare") {
    compareDocuments();
    return;
  }

  if (!inputText.trim()) return;

  if (inputText.length > 5000) {
    alert("Text too long (max 5,000 characters)");
    return;
  }

  setIsProcessing(true);
  setOutputText("");

  const API_URL =
    import.meta.env.VITE_API_URL ||
    "https://my-backend-1-qdhh.onrender.com";

  const controller = new AbortController();

  // Allow up to 2 minutes for AI processing.
  const timeout = setTimeout(() => controller.abort(), 120000);

  const payload = {
    text: inputText,
    tool: selectedTool,
    contentType: selectedTool === "grammar"
      ? selectedContentType + ". STRICT GRAMMAR CORRECTION: Fix grammar, spelling and punctuation only. Preserve original wording and meaning. Return only corrected text. No headings, explanations or paraphrasing."
      : selectedContentType,
    instructions: selectedTool === "tone"
      ? [instructions.trim(), "STRICT TONE ADJUSTMENT: Change only the tone and style. Preserve original meaning, facts, intent and approximate length. Do not add new requests, claims, deadlines, headings, greetings or signatures. Return only the revised text."].filter(Boolean).join("\n")
      : instructions.trim(),
    ...(selectedTool === "tone" ? { tone: selectedTone } : {}),
    ...(selectedTool === "translate" ? { language: selectedLanguage } : {}),
  };

  try {
    const user = auth.currentUser;

    if (!user) {
      throw new Error("Please sign in to continue.");
    }

    const token = await user.getIdToken();

    const response = await fetch(`${API_URL}/api/writer/ai`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const messages: Record<number, string> = {
        401: "Please sign in to continue.",
        402: "Your AI credits are exhausted. Free credits renew daily at midnight UTC.",
        403: "Your account could not be authorized. Please check your membership.",
        429: "Please wait a moment and try again.",
      };

      throw new Error(
        messages[response.status] ||
        "AI service temporarily unavailable. Please try again."
      );
    }

    const data = await response.json();

    if (!data?.result) {
      throw new Error("The AI service returned an empty response.");
    }

    let result = String(data.result).trim();

    if (selectedTool === "grammar") {
      result = result
        .replace(/^(?:I['’]?ll correct the grammar for you|Here is the (?:corrected|rewritten) text|The corrected text is|Grammar correction|Corrected sentence|Corrected text|Corrected version|Grammar corrected)[.:]?\s*/i, "")
        .replace(/\n\s*\(?(?:I fixed|I corrected|I changed|I made a few minor adjustments|Explanation:|Changes made:)[\s\S]*$/i, "")
        .trim();
    }

    setOutputText(result);
   } catch (error: unknown) {
      if (error instanceof DOMException && error.name === "AbortError") {
       setOutputText(
        "The AI request timed out. Please try again."
      );
    } else {
      setOutputText(
        error instanceof Error ? error.message : "Processing failed. Please try again."
      );
    }
  } finally {
    clearTimeout(timeout);
    setIsProcessing(false);
  }
};
const handleCopy = async () => {
    if (!outputText) return;
    await navigator.clipboard.writeText(outputText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExport = () => {
    if (!outputText) return;

    const blob = new Blob([outputText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `AIWrite-${selectedTool}-${Date.now()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background"
      style={{
        colorScheme: "light",
        "--background": "40 30% 97%",
        "--foreground": "220 25% 15%",
        "--card": "0 0% 100%",
        "--card-foreground": "220 25% 15%",
        "--primary": "150 60% 35%",
        "--primary-foreground": "0 0% 100%",
        "--muted": "150 15% 94%",
        "--muted-foreground": "220 10% 40%",
        "--border": "150 12% 82%",
        "--accent": "150 35% 91%",
        "--accent-foreground": "150 60% 25%"
      } as React.CSSProperties}>
      <div className="flex flex-col lg:flex-row min-h-screen bg-[#F7F2EC]">
      <aside className="w-full lg:w-72 shrink-0 bg-white border-r border-[#DDD2C7] p-5">
        <div className="flex items-center gap-3 mb-4">
          <img src="/logo.png" className="w-10 h-10 object-contain" alt="NOAH" />
          <div>
            <strong className="text-[#171717]">NOAH AI Writer</strong>

          </div>
        </div>

        <Link to="/dashboard"
          className="block mb-4 px-3 py-2 text-sm font-semibold text-green-700">
          ← Back to Dashboard
        </Link>

        <p className="px-3 mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">
          Document Tools
        </p>

        <nav className="space-y-1">
          {tools.map(tool => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  if (tool.id === "compare" && selectedTool !== "compare") {
                    handleReset();
                  }
                  setSelectedTool(tool.id);
                }}
                className={`flex items-center gap-3 w-full rounded-lg px-3 py-2.5 text-sm font-semibold text-left ${
                  selectedTool === tool.id
                    ? "bg-[#176B45] text-white"
                    : "text-[#6B625B] hover:bg-[#F7F2EC]"
                }`}
              >
                <Icon className="w-5 h-5" />
                {tool.label}
              </button>
            );
          })}
        </nav>

      <div className="mt-5 pt-4 border-t space-y-3">




        <details className="mb-3 rounded-lg border border-border bg-white px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">
            Document Settings
          </summary>
          <div className="pt-3">
        {/* Content Type Selection */}
        <ContentTypeSelector
          selectedType={selectedContentType}
          onSelect={setSelectedContentType}
        />

          </div>
        </details>

        <div className="mt-3 mb-3">
{/* Additional Options for Tone/Translate */}
        {selectedTool === "tone" && (
          <ToneSelector
            tones={tones}
            selectedTone={selectedTone}
            onSelect={setSelectedTone}
          />
        )}
        {selectedTool === "translate" && (
          <LanguageSelector
            languages={languages}
            selectedLanguage={selectedLanguage}
            onSelect={setSelectedLanguage}
          />
        )}
        </div>




        <div
          className="mb-3 px-4 py-2 border border-border rounded-lg bg-white text-gray-800"
          onDragOver={e => e.preventDefault()}
          onDrop={e => {
            e.preventDefault();
            if (!importing) void importFiles(Array.from(e.dataTransfer.files));
          }}
        >


          <input
            className="w-full text-xs file:mr-4 file:border-0 file:rounded-lg file:bg-green-700 file:text-white file:px-4 file:py-2 file:cursor-pointer"
            type="file"
            multiple
            disabled={importing}
            accept=".pdf,.docx,.txt,.md,image/*"
            onChange={e => {
              void importFiles(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
          {importing && <p>Extracting document text...</p>}
          {fileNames.map((name, i) => (
            <p key={i} className="text-sm text-green-700">✓ {name}</p>
          ))}
          {fileError && <p className="text-red-600">{fileError}</p>}
        </div>

        {/* Main Content Area */}

        <div className="mb-3 rounded-lg border border-border bg-card p-2">
          <div className="flex flex-col items-stretch gap-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSave}
                onChange={e => setAutoSave(e.target.checked)}
              />
              Auto-save locally
            </label>

            <button type="button"
              onClick={restoreDraft}
              className="border rounded-md px-3 py-1.5">
              Restore Draft
            </button>

            <button type="button"
              onClick={saveVersion}
              className="border rounded-md px-3 py-1.5">
              Save Version
            </button>

            <button type="button"
              onClick={openHistory}
              className="border rounded-md px-3 py-1.5">
              Version History
            </button>

            <span className="text-green-700 text-xs">
              {saveStatus}
            </span>
          </div>

          {historyOpen && (
            <div className="mt-3 border-t pt-3">
              <div className="flex justify-between mb-3">
                <strong className="text-sm">Saved Versions</strong>
                <button type="button"
                  onClick={clearSavedDrafts}
                  className="text-xs text-red-600">
                  Clear Local History
                </button>
              </div>

              {versions.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No saved versions.
                </p>
              )}

              <div className="max-h-48 overflow-y-auto space-y-2">
                {versions.map(version => (
                  <div key={version.id}
                    className="flex items-center justify-between border rounded-lg p-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">
                        {new Date(version.id).toLocaleString()}
                      </p>
                      <p className="text-sm truncate">
                        {(version.output || version.input).slice(0, 80)}
                      </p>
                    </div>

                    <button type="button"
                      className="text-sm text-green-700 ml-3"
                      onClick={() => {
                        if (!window.confirm("Replace current text with this version?")) return;
                        setInputText(version.input);
                        setPlainOutput(version.output);
                        setOutputRich(version.rich || null);
                        setHistoryOpen(false);
                        setSaveStatus("Version restored");
                      }}>
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <details className="mb-3 rounded-lg border border-border bg-card px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">
            AI Instructions
          </summary>
          <textarea
            value={instructions}
            onChange={e => setInstructions(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Example: Use Canadian English. Preserve names, dates and legal references."
            className="mt-3 w-full rounded-lg border border-border bg-background p-3 text-sm resize-y focus:outline-none"
          />
          <div className="text-xs text-muted-foreground text-right">
            {instructions.length}/1000
          </div>
        </details>

        </div>
</aside>
      <main className="flex-1 min-w-0 w-full max-w-[1180px] mx-auto px-6 py-5 flex flex-col justify-center lg:min-h-screen">
<div className="grid lg:grid-cols-2 gap-4">

          {/* Input Section */}
          <div className="space-y-3">


            <div className="flex items-center justify-between min-h-[40px]">
              <label className="text-sm font-medium text-foreground">{selectedTool === "compare" ? "Original Document" : "Source Document"}</label>
              <div className="flex items-center gap-3">

                <button
                  type="button"
                  onClick={() => setScanOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 transition-all"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Scan with NOAH
                </button>
              </div>
            </div>

            <div className="relative">

              <div className="flex items-center gap-4 h-11 border border-border bg-card rounded-t-xl px-3 text-xs text-muted-foreground">
                <span>{inputText.trim() ? inputText.trim().split(/\s+/).length : 0} Words In</span>

              </div>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Paste or type your text here..."
                className="block w-full h-[clamp(320px,58vh,650px)] p-5 bg-card border border-border border-t-0 rounded-b-xl resize-none focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all custom-scrollbar text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {/* Action Bar */}
            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={handleReset}
                disabled={!inputText && !outputText && !revisedText}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium border border-border rounded-lg bg-card text-foreground hover:bg-accent hover:text-accent-foreground active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </button>

              <button
                type="button"
                onClick={handleProcess}
                disabled={isProcessing || importing || !inputText.trim() ||
      (selectedTool === "compare" && !revisedText.trim())}
                className="flex items-center gap-2 px-5 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-all"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Processing...
                  </>
                ) : (
                  <>
                    {tools.find(t => t.id === selectedTool)?.label || "Process"} <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Output Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between min-h-[40px]">
              <label className="text-sm font-medium text-foreground">{selectedTool === "compare" ? "Revised Document" : "Document Editor"}</label>

    {selectedTool === "compare" && (
      <label className="cursor-pointer text-xs font-medium text-[#176B45]">
        Upload Revised
        <input
          type="file"
          accept=".pdf,.docx,.txt,.md,image/*"
          className="hidden"
          disabled={importing}
          onChange={(e) => {
            void importFiles(Array.from(e.target.files || []), "revised");
            e.target.value = "";
          }}
        />
      </label>
    )}

              <div className="flex flex-wrap items-center gap-2">
                {[
                  ["docx", "Export Word"],
                  ["pdf", "Export PDF"],
                  ["txt", "Export TXT"]
                ].map(([format, label]) => (
                  <button
                    key={format}
                    type="button"
                    disabled={(!outputText.trim() && !inputText.trim()) || isProcessing}
                    onClick={() => exportDocument(format)}
                    className="flex items-center gap-1 px-3 py-2 rounded-lg bg-[#176B45] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!outputText.trim() || isProcessing}
                  onClick={handleCopy}
                  className="px-3 py-2 border rounded-lg text-xs disabled:opacity-40"
                >
                  {copied ? "Copied!" : "Copy Output"}
                </button>
              </div>
            </div>

            <div className="relative">
              {isProcessing && (
                <div className="absolute inset-0 bg-background/60 backdrop-blur-[1px] flex justify-center items-center rounded-xl z-10">
                  <RefreshCw className="w-8 h-8 text-primary animate-spin" />
                </div>
              )}

              <div className="flex items-center gap-1 h-11 overflow-x-auto border border-border bg-card rounded-t-xl px-2">
                {[
                  ["B", "Bold", () => editor?.chain().focus().toggleBold().run()],
                  ["I", "Italic", () => editor?.chain().focus().toggleItalic().run()],
                  ["U", "Underline", () => editor?.chain().focus().toggleUnderline().run()],
                  ["H1", "Heading", () => editor?.chain().focus().toggleHeading({ level: 1 }).run()],
                  ["H2", "Subheading", () => editor?.chain().focus().toggleHeading({ level: 2 }).run()],
                  ["• List", "Bullet list", () => editor?.chain().focus().toggleBulletList().run()],
                  ["1. List", "Numbered list", () => editor?.chain().focus().toggleOrderedList().run()],
                  ["Quote", "Quotation", () => editor?.chain().focus().toggleBlockquote().run()],
                  ["↶", "Undo", () => editor?.chain().focus().undo().run()],
                  ["↷", "Redo", () => editor?.chain().focus().redo().run()]
                ].map(([label, title, action]) => (
                  <button
                    key={String(title)}
                    type="button"
                    title={String(title)}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => (action as () => void)()}
                    className={`shrink-0 px-2 py-1 rounded text-sm font-medium ${
                      (
                        label === "B" && editor?.isActive("bold") ||
                        label === "I" && editor?.isActive("italic") ||
                        label === "U" && editor?.isActive("underline") ||
                        label === "H1" && editor?.isActive("heading", { level: 1 }) ||
                        label === "H2" && editor?.isActive("heading", { level: 2 }) ||
                        label === "• List" && editor?.isActive("bulletList") ||
                        label === "1. List" && editor?.isActive("orderedList") ||
                        label === "Quote" && editor?.isActive("blockquote")
                      ) ? "bg-green-100 text-green-800" : "hover:bg-green-50"
                    }`}>
                    {String(label)}
                  </button>
                ))}
              </div>

              <div className="relative">
                {selectedTool !== "compare" && editor?.isEmpty && (
                  <div className="absolute top-5 left-5 text-sm text-muted-foreground pointer-events-none">
                    Write your document here...
                  </div>
                )}
              {selectedTool === "compare" ? (
      <textarea
        value={revisedText}
        onChange={e => setRevisedText(e.target.value)}
        placeholder="Upload or paste the revised document..."
        className="w-full h-[clamp(320px,58vh,650px)] p-5 bg-card text-foreground resize-none outline-none"
      />
    ) : (
      <EditorContent
                editor={editor}
                className="block w-full h-[clamp(320px,58vh,650px)] overflow-y-auto p-5 bg-card border border-border border-t-0 rounded-b-xl custom-scrollbar"
              />
    )}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground px-2 py-2">
                <span>{wordCount} Words Out</span>

                <span>Reading time: {Math.ceil(wordCount / 200)} min</span>
                <span>Readability: {wordCount ? readability + "/100" : "—"}</span>
                <span>Possible passive voice: {passiveCount}</span>
              </div>

            </div>
          </div>

        </div>

{selectedTool === "compare" && comparison && (
  <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-6">
    <section className="bg-card text-foreground border border-border rounded-xl w-full max-w-4xl max-h-[85vh] flex flex-col p-6 shadow-xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Comparison Results</h2>
        <button
          onClick={() => setComparison(null)}
          className="px-4 py-2 border rounded-lg"
        >
          Close
        </button>
      </div>

      <div className="flex flex-wrap gap-4 text-sm mb-4">
        <span className="text-green-700">
          Added: {comparison.filter(x => x.kind === "added").length}
        </span>
        <span className="text-red-700">
          Removed: {comparison.filter(x => x.kind === "removed").length}
        </span>
      </div>

      <div className="overflow-y-auto min-h-0 leading-relaxed whitespace-pre-wrap break-words border rounded-lg p-4">
        {comparison.map((part, index) => (
          <span key={index} className={
            part.kind === "added"
              ? "bg-green-100 text-green-800 underline"
              : part.kind === "removed"
              ? "bg-red-100 text-red-800 line-through"
              : ""
          }>{part.text}</span>
        ))}
      </div>
    </section>
  </div>
)}
</main>
      </div>

      <ScanWithNoah
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onTextExtracted={(text) => {
          setInputText(text);
          setOutputText("");
        }}
      />
    </div>
  );
}
