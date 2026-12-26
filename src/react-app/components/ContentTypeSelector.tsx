import {
  Book,
  BookOpen,
  FileText,
  FileBarChart,

} from "lucide-react";

const contentTypes = [
  { id: "document", label: "General Document", icon: FileText },
  { id: "letter", label: "Correspondence", icon: FileText },
  { id: "report", label: "Report", icon: FileBarChart },
  { id: "business", label: "Business Document", icon: Book },
  { id: "legal", label: "Legal Document", icon: FileText },
  { id: "academic", label: "Academic Document", icon: BookOpen },
  { id: "proposal", label: "Proposal", icon: FileText },
  { id: "memo", label: "Memorandum", icon: FileText },
];

interface ContentTypeSelectorProps {
  selectedType: string;
  onSelect: (type: string) => void;
}

export function ContentTypeSelector({ selectedType, onSelect }: ContentTypeSelectorProps) {
  return (
    <div className="mb-6">
      <h2 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wider">
        Document Type
      </h2>

      <div className="flex flex-wrap gap-2">
        {contentTypes.map((type) => {
          const Icon = type.icon;
          const isSelected = selectedType === type.id;

          return (
            <button
              key={type.id}
              onClick={() => onSelect(type.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                isSelected
                  ? "bg-primary/15 text-primary border border-primary/30"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground hover:border-border/80"
              }`}
            >
              <Icon className="w-4 h-4" />
              {type.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { contentTypes };
