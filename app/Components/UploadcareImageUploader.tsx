
"use client";

import React from "react";
import Image from "next/image";
import {
  FileUploaderRegular,
} from "@uploadcare/react-uploader/next";

import "@uploadcare/react-uploader/core.css";

import { LuCheck, LuTrash2, LuUpload } from "react-icons/lu";

interface UploadcareImageUploaderProps {
  value?: string;
  onChange: (url: string) => void;
}

export default function UploadcareImageUploader({
  value,
  onChange,
}: UploadcareImageUploaderProps) {
  const pubkey = process.env.NEXT_PUBLIC_UPLOADCARE_PUBLIC_KEY;

  const handleSuccess = (entry: { cdnUrl?: string }) => {
    if (entry?.cdnUrl) {
      onChange(entry.cdnUrl);
    }
  };

  const handleClear = () => {
    onChange("");
  };

  if (!pubkey) {
    return (
      <p className="text-sm text-red-500">
        Uploadcare public key is missing.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {value ? (
        <div className="relative group w-full h-44 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-900">
          <Image
            src={value}
            alt="Uploaded Futsal Ground"
            fill
            unoptimized
            className="w-full h-full object-cover"
          />

          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-3">
            <span className="text-xs font-bold text-white bg-black/70 px-3 py-1.5 rounded-full border border-white/20 flex items-center gap-1.5">
              <LuCheck className="text-[#B7F34A]" />
              Uploaded with Uploadcare
            </span>

            <button
              type="button"
              onClick={handleClear}
              className="p-2 rounded-lg bg-red-500/80 hover:bg-red-500 text-white transition cursor-pointer"
              title="Remove image"
            >
              <LuTrash2 size={16} />
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl border border-dashed border-zinc-700 bg-[#161F29]/60 hover:border-[#B7F34A]/50 transition flex flex-col items-center justify-center text-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-[#111820] border border-zinc-800 flex items-center justify-center text-[#B7F34A]">
            <LuUpload size={20} />
          </div>

          <div>
            <p className="text-xs font-bold text-white">
              Upload Arena Photo with Uploadcare
            </p>
            <p className="text-[10px] text-zinc-400 mt-0.5">
              High-resolution PNG, JPG or WebP
            </p>
          </div>

          <div className="mt-1">
            <FileUploaderRegular
              pubkey={pubkey}
              ctxName="futsal-arena-uploader"
              imgOnly={true}
              multiple={false}
              sourceList="local, url, camera"
              classNameUploader="uc-dark"
              onFileUploadSuccess={handleSuccess}
            />
          </div>
        </div>
      )}
    </div>
  );
}
