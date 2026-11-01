"use client";

/**
 * @file ScreenshotRosterImporter.tsx
 * @description AI-powered multi-image roster parser and validation interface.
 * 
 * ### Capabilities:
 * - **Multi-file Ingestion**: Accepts sleeper/league screenshot uploads (PNG, JPG, HEIC, WEBP).
 * - **Client-side Compression**: Downscales large images before network transit using `src/lib/image-compression.ts`.
 * - **Server Vision Extraction**: Calls `/api/extract-roster` (powered by Google Gemini) to parse names,
 *   positions, and rookie picks out of league screenshots.
 * - **Staging & Interactive Review**: Allows commissioners to review extracted assets, adjust rankings,
 *   fix misrecognized positions, and remove duplicates before committing the pool to Firestore.
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import { 
  UploadCloud, 
  Image as ImageIcon, 
  Trash2, 
  Plus, 
  Sparkles, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  Download, 
  RefreshCw, 
  Search,
  X,
  FileCheck,
  Eye,
  Maximize2,
  FileText,
  Zap,
  Info,
  Ban,
  Undo2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Player, Position, VALID_POSITIONS } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import Papa from "papaparse";
import { compressScreenshot, formatBytes, isHeicFile } from "@/lib/image-compression";

export interface QueuedScreenshot {
  id: string;
  name: string;
  dataUrl: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  width: number;
  height: number;
  uploadedAt: number;
}

export interface ExtractedAsset {
  tempId: string;
  rank: number;
  name: string;
  position: Position;
  age: number;
  isPick: boolean;
  inferredFields?: string[];
  notes?: string;
}

export interface DiscountedAsset {
  tempId: string;
  name: string;
  position: Position;
  age: number;
  isPick: boolean;
  tradedTo?: string;
  discountReason?: string;
  notes?: string;
}

interface ScreenshotRosterImporterProps {
  onConfirmPool: (players: Player[]) => void;
  onCancel?: () => void;
}

export function ScreenshotRosterImporter({ onConfirmPool, onCancel }: ScreenshotRosterImporterProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [images, setImages] = useState<QueuedScreenshot[]>([]);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedAssets, setExtractedAssets] = useState<ExtractedAsset[]>([]);
  const [discountedAssets, setDiscountedAssets] = useState<DiscountedAsset[]>([]);
  const [showDiscountedDrawer, setShowDiscountedDrawer] = useState(false);
  const [hasExtracted, setHasExtracted] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [selectedPosFilter, setSelectedPosFilter] = useState<string>("ALL");
  const [isDragOver, setIsDragOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [previewModalImage, setPreviewModalImage] = useState<QueuedScreenshot | null>(null);

  // Process and compress a list of files or blobs
  const processFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return;
    setIsProcessingFiles(true);

    let addedCount = 0;
    let heicCount = 0;
    const newItems: QueuedScreenshot[] = [];

    for (const file of files) {
      const isImage = file.type.startsWith("image/") || isHeicFile(file);
      if (!isImage) continue;

      if (isHeicFile(file)) {
        heicCount++;
      }

      try {
        const compressed = await compressScreenshot(file, file.name, 1600, 0.88);
        newItems.push({
          id: `img-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          dataUrl: compressed.dataUrl,
          originalSizeBytes: compressed.originalSizeBytes,
          compressedSizeBytes: compressed.compressedSizeBytes,
          width: compressed.width,
          height: compressed.height,
          uploadedAt: Date.now(),
        });
        addedCount++;
      } catch (err: any) {
        console.error("Failed to compress image:", file.name, err);
        toast({
          variant: "destructive",
          title: "Image Processing Error",
          description: err.message || `Failed to process ${file.name}.`,
        });
      }
    }

    if (newItems.length > 0) {
      setImages((prev) => [...prev, ...newItems]);
      const totalSavings = newItems.reduce((acc, curr) => acc + (curr.originalSizeBytes - curr.compressedSizeBytes), 0);
      toast({
        title: `${addedCount} Screenshot${addedCount > 1 ? "s" : ""} Added`,
        description: `${heicCount > 0 ? `Converted ${heicCount} Apple HEIC image${heicCount > 1 ? "s" : ""}. ` : ""}Optimized for fast AI extraction (saved ${formatBytes(totalSavings)} in memory).`,
      });
    } else {
      toast({
        variant: "destructive",
        title: "No Valid Images",
        description: "Please select standard image files (PNG, JPG, WebP, HEIC).",
      });
    }

    setIsProcessingFiles(false);
  }, [toast]);

  // Global & dropzone clipboard paste listener
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile();
          if (file) {
            imageFiles.push(file);
          }
        }
      }

      if (imageFiles.length > 0) {
        e.preventDefault();
        await processFiles(imageFiles);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [processFiles]);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      processFiles(files);
      e.target.value = "";
    }
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files) {
      processFiles(Array.from(e.dataTransfer.files));
    }
  };

  // Helper to load a demo fantasy screenshot with both active and traded-away picks
  const handleLoadSampleScreenshot = async () => {
    setIsProcessingFiles(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1170;
      canvas.height = 2050;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        // Dark theme like Sleeper
        ctx.fillStyle = "#111827";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Header bar
        ctx.fillStyle = "#1F2937";
        ctx.fillRect(0, 0, canvas.width, 140);
        ctx.fillStyle = "#F3F4F6";
        ctx.font = "bold 44px sans-serif";
        ctx.fillText("Orphan Team #1 - Roster & Picks", 50, 90);

        // Starters section header
        ctx.fillStyle = "#374151";
        ctx.fillRect(0, 160, canvas.width, 60);
        ctx.fillStyle = "#9CA3AF";
        ctx.font = "bold 28px sans-serif";
        ctx.fillText("ACTIVE ROSTER", 50, 202);

        // Player entries
        const demoPlayers = [
          { pos: "QB", name: "C.J. Stroud", age: "23", team: "HOU" },
          { pos: "RB", name: "Bijan Robinson", age: "22", team: "ATL" },
          { pos: "RB", name: "Breece Hall", age: "23", team: "NYJ" },
          { pos: "WR", name: "Ja'Marr Chase", age: "24", team: "CIN" },
          { pos: "WR", name: "CeeDee Lamb", age: "25", team: "DAL" },
          { pos: "WR", name: "Malik Nabers", age: "21", team: "NYG" },
          { pos: "TE", name: "Trey McBride", age: "24", team: "ARI" },
          { pos: "QB", name: "Jordan Love", age: "25", team: "GB" },
          { pos: "RB", name: "Kyren Williams", age: "24", team: "LAR" },
          { pos: "WR", name: "Garrett Wilson", age: "24", team: "NYJ" },
          { pos: "WR", name: "Drake London", age: "23", team: "ATL" },
          { pos: "TE", name: "Brock Bowers", age: "22", team: "LV" },
        ];

        let y = 260;
        demoPlayers.forEach((p, idx) => {
          ctx.fillStyle = idx % 2 === 0 ? "#182234" : "#111827";
          ctx.fillRect(30, y - 40, canvas.width - 60, 80);

          ctx.fillStyle = p.pos === "QB" ? "#EF4444" : p.pos === "RB" ? "#10B981" : p.pos === "WR" ? "#3B82F6" : "#F59E0B";
          ctx.fillRect(50, y - 28, 70, 56);
          ctx.fillStyle = "#FFFFFF";
          ctx.font = "bold 28px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(p.pos, 85, y + 10);
          ctx.textAlign = "left";

          ctx.fillStyle = "#F9FAFB";
          ctx.font = "bold 34px sans-serif";
          ctx.fillText(p.name, 150, y + 8);

          ctx.fillStyle = "#9CA3AF";
          ctx.font = "26px sans-serif";
          ctx.fillText(`${p.team} · Age ${p.age}`, 650, y + 8);

          y += 95;
        });

        // Draft picks section
        ctx.fillStyle = "#374151";
        ctx.fillRect(0, y + 20, canvas.width, 60);
        ctx.fillStyle = "#9CA3AF";
        ctx.font = "bold 28px sans-serif";
        ctx.fillText("FUTURE DRAFT CAPITAL", 50, y + 62);
        y += 120;

        const demoPicks = [
          { text: "2025 Round 1 (1.02)", sub: "Own pick", isTradedAway: false },
          { text: "2025 Round 2 - Traded to @CommissionerDave", sub: "Traded to @CommissionerDave", isTradedAway: true },
          { text: "2025 Round 1 (1.09) from @ManagerBob", sub: "from @ManagerBob (Owned)", isTradedAway: false },
          { text: "2025 Round 2", sub: "Team A 2nd (Multi-team)", isTradedAway: false },
          { text: "2025 Round 2", sub: "Team B 2nd (Multi-team)", isTradedAway: false },
          { text: "2026 Round 1", sub: "Own pick", isTradedAway: false },
        ];

        demoPicks.forEach((pick, idx) => {
          ctx.fillStyle = idx % 2 === 0 ? "#1e293b" : "#0f172a";
          ctx.fillRect(30, y - 40, canvas.width - 60, 75);

          // Pick badge color: Purple for owned, Muted Gray/Red border for traded away
          ctx.fillStyle = pick.isTradedAway ? "#475569" : "#8B5CF6";
          ctx.fillRect(50, y - 25, 90, 50);
          ctx.fillStyle = "#FFFFFF";
          ctx.font = "bold 24px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("PICK", 95, y + 10);
          ctx.textAlign = "left";

          ctx.fillStyle = pick.isTradedAway ? "#F87171" : "#E0E7FF";
          ctx.font = "bold 32px sans-serif";
          ctx.fillText(pick.text, 170, y + 8);

          if (pick.isTradedAway) {
            ctx.fillStyle = "#EF4444";
            ctx.font = "bold 22px sans-serif";
            ctx.fillText("[TRADED OUT]", 920, y + 8);
          }

          y += 85;
        });

        // Taxi Squad section with picks and developmental players
        ctx.fillStyle = "#374151";
        ctx.fillRect(0, y + 20, canvas.width, 60);
        ctx.fillStyle = "#9CA3AF";
        ctx.font = "bold 28px sans-serif";
        ctx.fillText("TAXI SQUAD & TRADED PICKS", 50, y + 62);
        y += 110;

        const taxiItems = [
          { type: "PICK", name: "2025 Round 3 (3.04)", isTradedAway: false },
          { type: "PLAYER", pos: "WR", name: "Ricky Pearsall", team: "SF", age: "24", isTradedAway: false },
          { type: "PICK", name: "2026 Round 3 - Traded to @TradePartner", isTradedAway: true },
        ];

        taxiItems.forEach((item, idx) => {
          ctx.fillStyle = idx % 2 === 0 ? "#1e293b" : "#0f172a";
          ctx.fillRect(30, y - 40, canvas.width - 60, 75);

          if (item.type === "PICK") {
            ctx.fillStyle = item.isTradedAway ? "#475569" : "#8B5CF6";
            ctx.fillRect(50, y - 25, 90, 50);
            ctx.fillStyle = "#FFFFFF";
            ctx.font = "bold 24px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("PICK", 95, y + 10);
            ctx.textAlign = "left";

            ctx.fillStyle = item.isTradedAway ? "#F87171" : "#E0E7FF";
            ctx.font = "bold 32px sans-serif";
            ctx.fillText(item.name, 170, y + 8);

            if (item.isTradedAway) {
              ctx.fillStyle = "#EF4444";
              ctx.font = "bold 22px sans-serif";
              ctx.fillText("[TRADED OUT]", 920, y + 8);
            }
          } else {
            ctx.fillStyle = "#3B82F6";
            ctx.fillRect(50, y - 25, 70, 50);
            ctx.fillStyle = "#FFFFFF";
            ctx.font = "bold 26px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(item.pos!, 85, y + 10);
            ctx.textAlign = "left";

            ctx.fillStyle = "#F9FAFB";
            ctx.font = "bold 32px sans-serif";
            ctx.fillText(item.name, 150, y + 8);

            ctx.fillStyle = "#9CA3AF";
            ctx.font = "24px sans-serif";
            ctx.fillText(`${item.team} · Age ${item.age}`, 650, y + 8);
          }

          y += 85;
        });

        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        const compressed = await compressScreenshot(dataUrl, "sample_orphan_roster.jpg");

        setImages((prev) => [
          ...prev,
          {
            id: `sample-${Date.now()}`,
            name: "Sample Sleeper Orphan Roster.jpg",
            dataUrl: compressed.dataUrl,
            originalSizeBytes: compressed.originalSizeBytes,
            compressedSizeBytes: compressed.compressedSizeBytes,
            width: compressed.width,
            height: compressed.height,
            uploadedAt: Date.now(),
          },
        ]);

        toast({
          title: "Sample Screenshot Loaded",
          description: "Roster queued with both owned picks and traded-away picks to test discounting.",
        });
      }
    } catch (err) {
      console.error("Failed to generate demo screenshot:", err);
    } finally {
      setIsProcessingFiles(false);
    }
  };

  const handleExtract = async () => {
    if (images.length === 0) {
      toast({
        variant: "destructive",
        title: "No Screenshots Queued",
        description: "Please upload or paste at least one roster screenshot.",
      });
      return;
    }

    setIsExtracting(true);
    setStatusMessage("Analyzing screenshots with Gemini...");

    try {
      const payload = {
        images: images.map((img) => img.dataUrl),
      };

      setStatusMessage("Extracting players, identifying picks, and discounting traded-away assets...");
      const res = await fetch("/api/extract-roster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: "Server error" }));
        throw new Error(errorData.error || `HTTP error ${res.status}`);
      }

      const data = await res.json();
      const rawAssets = data.assets || [];
      const rawDiscounted = data.discountedAssets || [];

      if (rawAssets.length === 0 && rawDiscounted.length === 0) {
        toast({
          variant: "destructive",
          title: "No Assets Found",
          description: "Could not detect player names or picks. Try higher resolution screenshots.",
        });
        setIsExtracting(false);
        setStatusMessage(null);
        return;
      }

      const formatted: ExtractedAsset[] = rawAssets.map((item: any, idx: number) => ({
        tempId: `asset-${Date.now()}-${idx}`,
        rank: idx + 1,
        name: (item.name || "").trim(),
        position: (VALID_POSITIONS.includes(item.position) ? item.position : item.isPick ? "PICK" : "WR") as Position,
        age: typeof item.age === "number" && !isNaN(item.age) ? item.age : item.isPick ? 2025 : 24,
        isPick: !!item.isPick || item.position === "PICK",
        inferredFields: item.inferredFields || [],
        notes: item.notes || "",
      }));

      const formattedDiscounted: DiscountedAsset[] = rawDiscounted.map((item: any, idx: number) => ({
        tempId: `discounted-${Date.now()}-${idx}`,
        name: (item.name || "").trim(),
        position: (VALID_POSITIONS.includes(item.position) ? item.position : "PICK") as Position,
        age: typeof item.age === "number" && !isNaN(item.age) ? item.age : 2025,
        isPick: true,
        tradedTo: item.tradedTo || "another manager",
        discountReason: item.discountReason || (item.tradedTo ? `Traded away to ${item.tradedTo}` : "Traded away to another manager"),
        notes: item.notes || "",
      }));

      setExtractedAssets(formatted);
      setDiscountedAssets(formattedDiscounted);
      setHasExtracted(true);
      setStatusMessage(null);

      if (formattedDiscounted.length > 0) {
        toast({
          title: "Extraction Complete",
          description: `${formatted.length} active assets identified. ${formattedDiscounted.length} traded-away pick${formattedDiscounted.length > 1 ? "s were" : " was"} automatically discounted.`,
        });
      } else {
        toast({
          title: "Extraction Complete",
          description: `Successfully identified ${formatted.length} players and draft picks.`,
        });
      }
    } catch (err: any) {
      console.error("Extraction error:", err);
      toast({
        variant: "destructive",
        title: "Extraction Failed",
        description: err.message || "Failed to process screenshots.",
      });
      setStatusMessage(null);
    } finally {
      setIsExtracting(false);
    }
  };

  const restoreDiscountedAsset = (tempId: string) => {
    const itemToRestore = discountedAssets.find((d) => d.tempId === tempId);
    if (!itemToRestore) return;

    setDiscountedAssets((prev) => prev.filter((d) => d.tempId !== tempId));

    const restored: ExtractedAsset = {
      tempId: `restored-${Date.now()}`,
      rank: extractedAssets.length + 1,
      name: itemToRestore.name,
      position: itemToRestore.position,
      age: itemToRestore.age,
      isPick: itemToRestore.isPick,
      notes: `Restored (was traded to ${itemToRestore.tradedTo || "another manager"})`,
    };

    setExtractedAssets((prev) => [...prev, restored]);
    toast({
      title: "Pick Restored to Draft Pool",
      description: `${itemToRestore.name} added back to active assets.`,
    });
  };

  const updateAsset = (tempId: string, field: keyof ExtractedAsset, value: any) => {
    setExtractedAssets((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const updated = { ...item, [field]: value };
        if (field === "position") {
          updated.isPick = value === "PICK";
          if (value === "PICK" && updated.age < 2000) {
            updated.age = 2025;
          }
        }
        return updated;
      })
    );
  };

  const removeAsset = (tempId: string) => {
    setExtractedAssets((prev) => {
      const next = prev.filter((item) => item.tempId !== tempId);
      return next.map((item, idx) => ({ ...item, rank: idx + 1 }));
    });
  };

  const addAssetRow = () => {
    const newRank = extractedAssets.length + 1;
    const newAsset: ExtractedAsset = {
      tempId: `asset-manual-${Date.now()}`,
      rank: newRank,
      name: "",
      position: "WR",
      age: 24,
      isPick: false,
      notes: "Manually added",
    };
    setExtractedAssets((prev) => [...prev, newAsset]);
  };

  const handleDeduplicate = () => {
    const seenPlayers = new Set<string>();
    const seenSpecificSlots = new Set<string>();
    const genericPickCounts: Record<string, number> = {};
    const deduplicated: ExtractedAsset[] = [];
    let preservedPickDuplicates = 0;

    extractedAssets.forEach((item) => {
      if (!item.isPick && item.position !== "PICK") {
        // NFL Player: deduplicate identical names across scrolling screenshots
        const pKey = item.name.trim().toLowerCase();
        if (!seenPlayers.has(pKey)) {
          seenPlayers.add(pKey);
          deduplicated.push(item);
        }
      } else {
        // Draft Pick:
        // Check if pick has an explicit slot like (1.01) or (2.04)
        const slotMatch = item.name.match(/\((\d\.\d\d)\)/);
        if (slotMatch) {
          // Specific pick slot: only one overall pick per slot
          const slotKey = `${item.age}:::${slotMatch[1]}`;
          if (!seenSpecificSlots.has(slotKey)) {
            seenSpecificSlots.add(slotKey);
            deduplicated.push(item);
          }
        } else {
          // Generic round pick (e.g. "2025 Round 2"):
          // Multi-team protection: PRESERVE multiple round picks belonging to different departing teams!
          const baseName = item.name.replace(/\s*\(Pick\s*#\d+\)/i, "").trim();
          genericPickCounts[baseName] = (genericPickCounts[baseName] || 0) + 1;
          const count = genericPickCounts[baseName];

          if (count > 1) {
            preservedPickDuplicates++;
          }

          deduplicated.push({
            ...item,
            name: count > 1 ? `${baseName} (Pick #${count})` : baseName,
            notes: count > 1 ? `Multi-team pick #${count}` : item.notes,
          });
        }
      }
    });

    const finalAssets = deduplicated.map((item, idx) => ({ ...item, rank: idx + 1 }));
    setExtractedAssets(finalAssets);
    toast({
      title: "Roster Deduplicated",
      description: `Pool cleaned to ${finalAssets.length} assets.${preservedPickDuplicates > 0 ? ` (${preservedPickDuplicates} multi-team round pick${preservedPickDuplicates > 1 ? "s" : ""} protected).` : ""}`,
    });
  };

  const handleExportCSV = () => {
    if (extractedAssets.length === 0) return;
    const csvData = extractedAssets.map((a) => ({
      rank: a.rank,
      name: a.name,
      position: a.position,
      age: a.age,
    }));
    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `extracted_rosters_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleConfirm = () => {
    const invalidRows = extractedAssets.filter((a) => !a.name.trim() || !a.position);
    if (invalidRows.length > 0) {
      toast({
        variant: "destructive",
        title: "Validation Error",
        description: `Please complete the name and position for all rows before confirming.`,
      });
      return;
    }

    if (extractedAssets.length === 0) {
      toast({
        variant: "destructive",
        title: "Empty Asset Pool",
        description: "At least one player or pick is required to initialize the draft.",
      });
      return;
    }

    const finalPlayers: Player[] = extractedAssets.map((a, idx) => ({
      id: `p-img-${idx}-${Date.now()}`,
      rank: a.rank || idx + 1,
      name: a.name.trim(),
      position: a.position,
      age: a.age,
    }));

    onConfirmPool(finalPlayers);
  };

  const filteredAssets = extractedAssets.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(filterQuery.toLowerCase());
    const matchesPos = selectedPosFilter === "ALL" || item.position === selectedPosFilter;
    return matchesSearch && matchesPos;
  });

  const positionCounts = extractedAssets.reduce((acc, curr) => {
    acc[curr.position] = (acc[curr.position] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const totalPayloadBytes = images.reduce((sum, img) => sum + img.compressedSizeBytes, 0);
  const totalOriginalBytes = images.reduce((sum, img) => sum + img.originalSizeBytes, 0);

  return (
    <div className="space-y-6">
      {/* Upload Zone & Queued Thumbnails */}
      {!hasExtracted ? (
        <div className="space-y-4">
          {/* Main Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 md:p-9 transition-all text-center flex flex-col items-center justify-center gap-3 relative ${
              isDragOver
                ? "border-sky-500 bg-sky-50/90 shadow-md scale-[1.005]"
                : "border-slate-300 hover:border-sky-400 bg-white/70 hover:bg-white/95"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/jpg,.heic,.heif,image/heic,image/heif"
              className="hidden"
              onChange={handleFileInputChange}
            />

            <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center shadow-xs">
              {isProcessingFiles ? (
                <Loader2 className="w-6 h-6 animate-spin text-sky-600" />
              ) : (
                <UploadCloud className="w-6 h-6" />
              )}
            </div>

            <div className="space-y-1 max-w-md">
              <p className="text-sm font-bold text-slate-900">
                Drag &amp; drop roster screenshots, or <span className="text-sky-600 underline">browse files</span>
              </p>
              <p className="text-xs text-slate-500">
                Tip: You can also copy a screenshot and press{" "}
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 border border-slate-200 rounded text-slate-700 font-semibold">
                  Ctrl+V
                </kbd>{" "}
                or{" "}
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 border border-slate-200 rounded text-slate-700 font-semibold">
                  ⌘+V
                </kbd>{" "}
                to paste directly from your clipboard!
              </p>
            </div>

            {/* Platform Badges with Tips */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] text-slate-500">
              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 font-medium">
                Sleeper
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 font-medium">
                MyFantasyLeague (MFL)
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 font-medium">
                ESPN
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 font-medium">
                Yahoo
              </span>
              <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 font-medium">
                iOS HEIC / HEIF
              </span>
            </div>

            {/* Quick Demo Test Action */}
            <div className="pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSampleScreenshot();
                }}
                disabled={isProcessingFiles}
                className="text-[11px] h-7 px-3 text-sky-700 hover:text-sky-800 hover:bg-sky-50 gap-1.5"
              >
                <Zap className="w-3 h-3 text-amber-500" />
                <span>Need a quick test? Load sample Sleeper screenshot (includes traded picks)</span>
              </Button>
            </div>
          </div>

          {/* Queued Screenshots List */}
          {images.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-slate-200/80 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>{images.length} Screenshot{images.length > 1 ? "s" : ""} Queued</span>
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500 font-mono text-[11px]">
                    Payload: {formatBytes(totalPayloadBytes)}
                    {totalOriginalBytes > totalPayloadBytes && (
                      <span className="text-emerald-600 font-semibold ml-1">
                        (-{Math.round(((totalOriginalBytes - totalPayloadBytes) / totalOriginalBytes) * 100)}% compressed)
                      </span>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs h-7 px-2.5 text-slate-700 hover:bg-slate-50 gap-1"
                  >
                    <Plus className="w-3 h-3 text-sky-600" />
                    <span>Add More</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setImages([])}
                    className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 h-7 px-2"
                  >
                    Clear All
                  </Button>
                </div>
              </div>

              {/* Responsive Thumbnails Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    className="group relative rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col"
                  >
                    <div className="relative aspect-4/3 bg-slate-100 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.dataUrl}
                        alt={img.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />

                      {/* Hover Overlay with Inspect & Delete */}
                      <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewModalImage(img)}
                          className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow transition-transform hover:scale-110"
                          title="Inspect screenshot"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeImage(img.id)}
                          className="w-8 h-8 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow transition-transform hover:scale-110"
                          title="Remove image"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="absolute top-1.5 left-1.5 bg-black/60 backdrop-blur-xs text-white text-[9px] font-mono font-bold px-1.5 py-0.5 rounded">
                        #{idx + 1}
                      </div>
                    </div>

                    <div className="p-2 space-y-0.5 bg-white">
                      <p className="text-[11px] font-semibold text-slate-800 truncate" title={img.name}>
                        {img.name}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>{img.width}×{img.height}</span>
                        <span className="text-sky-700 font-semibold">{formatBytes(img.compressedSizeBytes)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Extraction Trigger Bar */}
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>
                    Ready to extract {images.length} screenshot{images.length > 1 ? "s" : ""}. Traded-away picks will be automatically discounted.
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {onCancel && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onCancel}
                      className="text-xs text-slate-600 hover:text-slate-900 h-9 px-3"
                    >
                      Cancel
                    </Button>
                  )}
                  <Button
                    type="button"
                    onClick={handleExtract}
                    disabled={isExtracting || isProcessingFiles}
                    className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs h-9 px-5 rounded-xl shadow-[0_2px_10px_rgba(2,132,199,0.25)] gap-2 whitespace-nowrap"
                  >
                    {isExtracting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>{statusMessage || "Extracting..."}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 shrink-0 text-sky-200" />
                        <span>Extract Rosters &amp; Picks</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Editable Review Table */
        <div className="space-y-4">
          {/* Header Summary & Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200/80">
            <div>
              <div className="text-[11px] font-semibold text-sky-700 uppercase tracking-wider mb-0.5">
                AI Extraction Review
              </div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>{extractedAssets.length} Active Assets</span>
                <span className="text-slate-300 font-normal">|</span>
                <span className="text-xs font-normal text-slate-500">
                  Verify or edit names, positions, and ages before creating draft
                </span>
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setHasExtracted(false)}
                className="liquid-glass hover:bg-white text-slate-700 text-xs h-8 whitespace-nowrap shrink-0 gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-sky-600" />
                Upload More
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDeduplicate}
                className="liquid-glass hover:bg-white text-slate-700 text-xs h-8 whitespace-nowrap shrink-0 gap-1.5"
              >
                <FileCheck className="w-3.5 h-3.5 text-sky-600" />
                Deduplicate
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                className="liquid-glass hover:bg-white text-slate-700 text-xs h-8 whitespace-nowrap shrink-0 gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                Export CSV
              </Button>
            </div>
          </div>

          {/* Discounted (Traded-Away) Picks Alert & Drawer */}
          {discountedAssets.length > 0 && (
            <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-amber-100 border border-amber-300 text-amber-700 flex items-center justify-center shrink-0">
                    <Ban className="w-3.5 h-3.5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-amber-900 flex items-center gap-2">
                      <span>{discountedAssets.length} Traded-Away Pick{discountedAssets.length > 1 ? "s" : ""} Discounted</span>
                      <span className="text-[10px] font-semibold bg-amber-200/80 text-amber-800 px-1.5 py-0.5 rounded-full">
                        Excluded from pool
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-700">
                      Picks marked as traded away to another manager were automatically discounted so they don&apos;t enter the dispersal pool.
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDiscountedDrawer((prev) => !prev)}
                  className="text-[11px] h-7 px-2.5 bg-white hover:bg-amber-100 text-amber-900 border-amber-300 whitespace-nowrap shrink-0 gap-1"
                >
                  <span>{showDiscountedDrawer ? "Hide Discounted" : `Review Discounted (${discountedAssets.length})`}</span>
                </Button>
              </div>

              {showDiscountedDrawer && (
                <div className="pt-2 border-t border-amber-200/80 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {discountedAssets.map((asset) => (
                      <div
                        key={asset.tempId}
                        className="bg-white/90 border border-amber-200 rounded-lg p-2.5 flex items-center justify-between gap-2 shadow-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-xs font-semibold text-slate-800 truncate line-through opacity-75">
                            {asset.name}
                          </div>
                          <div className="text-[10px] text-amber-700 font-medium truncate">
                            {asset.discountReason || "Traded away to another manager"}
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => restoreDiscountedAsset(asset.tempId)}
                          className="text-[10px] h-6 px-2 text-sky-700 hover:text-sky-800 hover:bg-sky-50 whitespace-nowrap shrink-0 gap-1"
                          title="Include this pick in the draft pool anyway"
                        >
                          <Undo2 className="w-3 h-3" />
                          <span>Restore</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Breakdown Badges */}
          <div className="flex items-center gap-2 text-xs text-slate-600 flex-wrap">
            <span className="font-semibold text-slate-800">Distribution:</span>
            {["QB", "RB", "WR", "TE", "PICK", "DEF"].map((pos) => (
              <span
                key={pos}
                className={`cursor-pointer px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                  selectedPosFilter === pos
                    ? "bg-sky-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
                onClick={() => setSelectedPosFilter(selectedPosFilter === pos ? "ALL" : pos)}
              >
                {pos}: {positionCounts[pos] || 0}
              </span>
            ))}
          </div>

          {/* Filter & Add Row Toolbar */}
          <div className="flex items-center justify-between gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search extracted players or picks..."
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                className="liquid-glass-input text-xs h-8 pl-8 rounded-xl"
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={addAssetRow}
              className="liquid-glass hover:bg-white text-slate-800 text-xs h-8 whitespace-nowrap shrink-0 gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-sky-600" />
              Add Row
            </Button>
          </div>

          {/* Data Grid */}
          <div className="rounded-xl border border-slate-200/90 overflow-hidden bg-white/80 shadow-xs max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50/90 sticky top-0 z-10 border-b border-slate-200/90 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-3 w-16 text-center font-mono">Rank</th>
                  <th className="py-2.5 px-3">Player / Draft Pick Name</th>
                  <th className="py-2.5 px-3 w-28">Position</th>
                  <th className="py-2.5 px-3 w-24 font-mono">Age / Year</th>
                  <th className="py-2.5 px-3 w-32">Status</th>
                  <th className="py-2.5 px-3 w-12 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                      No matching assets found.
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map((asset) => {
                    const isInferred = asset.inferredFields && asset.inferredFields.length > 0;
                    return (
                      <tr
                        key={asset.tempId}
                        className="hover:bg-sky-50/30 transition-colors group"
                      >
                        <td className="py-1.5 px-3 text-center">
                          <input
                            type="number"
                            value={asset.rank}
                            onChange={(e) => updateAsset(asset.tempId, "rank", parseInt(e.target.value) || 0)}
                            className="w-12 text-center text-xs font-mono tabular-nums bg-transparent border border-transparent hover:border-slate-300 focus:border-sky-500 rounded px-1 py-0.5 text-slate-700"
                          />
                        </td>
                        <td className="py-1.5 px-3">
                          <input
                            type="text"
                            value={asset.name}
                            placeholder="Player or pick name..."
                            onChange={(e) => updateAsset(asset.tempId, "name", e.target.value)}
                            className={`w-full text-xs font-semibold bg-transparent border border-transparent hover:border-slate-300 focus:border-sky-500 rounded px-1.5 py-0.5 ${
                              asset.isPick ? "text-sky-800" : "text-slate-900"
                            }`}
                          />
                        </td>
                        <td className="py-1.5 px-3">
                          <Select
                            value={asset.position}
                            onValueChange={(val) => updateAsset(asset.tempId, "position", val as Position)}
                          >
                            <SelectTrigger className="h-7 text-xs font-semibold bg-white/70 border-slate-200">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white">
                              {VALID_POSITIONS.map((pos) => (
                                <SelectItem key={pos} value={pos} className="text-xs">
                                  {pos}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-1.5 px-3">
                          <input
                            type="number"
                            value={asset.age}
                            onChange={(e) => updateAsset(asset.tempId, "age", parseInt(e.target.value) || 0)}
                            className="w-16 text-xs font-mono tabular-nums bg-transparent border border-transparent hover:border-slate-300 focus:border-sky-500 rounded px-1.5 py-0.5 text-slate-700"
                          />
                        </td>
                        <td className="py-1.5 px-3">
                          {asset.isPick ? (
                            <span className="text-[10px] text-sky-700 font-semibold bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                              Pick
                            </span>
                          ) : isInferred ? (
                            <span
                              className="text-[10px] text-amber-700 font-semibold bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded cursor-help"
                              title={`Enriched: ${asset.inferredFields?.join(", ")}`}
                            >
                              Enriched ({asset.inferredFields?.join(",")})
                            </span>
                          ) : (
                            <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                              Verified
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => removeAsset(asset.tempId)}
                            className="text-slate-300 hover:text-rose-600 transition-colors p-1"
                            title="Remove asset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Confirm Commitment Strip */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Ready to populate draft pool with {extractedAssets.length} verified assets.</span>
            </div>

            <div className="flex items-center gap-3">
              {onCancel && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onCancel}
                  className="text-xs text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  Cancel
                </Button>
              )}
              <Button
                onClick={handleConfirm}
                className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs h-9 px-6 rounded-xl shadow-[0_2px_10px_rgba(2,132,199,0.25)] whitespace-nowrap shrink-0 transition-all gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirm Pool &amp; Configure Teams &rarr;</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Screenshot Inspection Modal */}
      <Dialog open={!!previewModalImage} onOpenChange={(open) => !open && setPreviewModalImage(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-slate-950 border-slate-800 text-white">
          <DialogHeader className="p-4 bg-slate-900/90 border-b border-slate-800 flex flex-row items-center justify-between">
            <div className="space-y-0.5">
              <DialogTitle className="text-sm font-bold text-white truncate max-w-lg">
                {previewModalImage?.name}
              </DialogTitle>
              <div className="text-xs text-slate-400 font-mono">
                {previewModalImage?.width} × {previewModalImage?.height} px · {formatBytes(previewModalImage?.compressedSizeBytes || 0)}
              </div>
            </div>
          </DialogHeader>

          <div className="max-h-[75vh] overflow-auto flex items-center justify-center p-4 bg-slate-950">
            {previewModalImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewModalImage.dataUrl}
                alt={previewModalImage.name}
                className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
