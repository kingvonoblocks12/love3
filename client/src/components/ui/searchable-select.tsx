import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchableSelectOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  allLabel?: string;
  triggerClassName?: string;
  contentWidth?: string;
  "data-testid"?: string;
}

export function SearchableSelect({
  options,
  value,
  onValueChange,
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  allLabel = "All",
  triggerClassName,
  contentWidth = "w-[240px]",
  "data-testid": testId,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = options.filter((o) =>
    o.label.toLowerCase().includes(search.toLowerCase())
  );

  const selectedLabel = value ? options.find((o) => o.value === value)?.label : null;

  const handleClose = () => {
    setOpen(false);
    setSearch("");
  };

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setSearch(""); }}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          data-testid={testId}
          className={cn(
            "w-full justify-between font-normal text-sm h-9 px-3",
            !selectedLabel && "text-muted-foreground",
            triggerClassName
          )}
        >
          <span className="truncate">{selectedLabel || placeholder}</span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className={cn("p-0", contentWidth)} align="start" sideOffset={4}>
        <div className="p-2 border-b border-border">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder={searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 text-xs"
              autoFocus
            />
          </div>
        </div>
        <div className="max-h-[220px] overflow-y-auto py-1">
          <button
            className={cn(
              "flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-muted/60 transition-colors text-left",
              !value && "bg-muted/40 font-medium"
            )}
            onClick={() => { onValueChange(""); handleClose(); }}
          >
            <Check className={cn("h-3.5 w-3.5 flex-shrink-0 text-primary", value ? "opacity-0" : "opacity-100")} />
            <span>{allLabel}</span>
          </button>
          {filtered.map((opt) => (
            <button
              key={opt.value}
              className={cn(
                "flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-muted/60 transition-colors text-left",
                value === opt.value && "bg-muted/40 font-medium"
              )}
              onClick={() => { onValueChange(opt.value); handleClose(); }}
            >
              <Check className={cn("h-3.5 w-3.5 flex-shrink-0 text-primary", value === opt.value ? "opacity-100" : "opacity-0")} />
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">
              No results found
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
