'use client';

import { Tag } from 'antd';
import {
  Archive,
  Binary,
  Braces,
  Cpu,
  FileType2,
  Image as ImageIcon,
  ListTree,
  PenTool,
  TextCursorInput,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

import type { RegistryIcon, ToolKind, TrustLevel } from '@/lib/registry';
import { KIND_LABELS, TRUST_LABELS } from '@/lib/registry';

const ICONS: Record<string, LucideIcon> = {
  'text-cursor-input': TextCursorInput,
  'file-type-2': FileType2,
  'pen-tool': PenTool,
  archive: Archive,
  image: ImageIcon,
  cpu: Cpu,
  braces: Braces,
  binary: Binary,
  'list-tree': ListTree,
};

const TRUST_COLORS: Record<TrustLevel, string> = {
  official: 'geekblue',
  verified: 'green',
  community: 'default',
};

const KIND_COLORS: Record<ToolKind, string> = {
  native: 'blue',
  web: 'cyan',
  download: 'orange',
};

export function ToolIcon({ icon, size = 26 }: { icon: RegistryIcon; size?: number }) {
  if (icon.type === 'url') {
    return (
      <img
        src={icon.url}
        alt=""
        width={size}
        height={size}
        style={{ objectFit: 'contain', display: 'block' }}
      />
    );
  }

  const Icon = ICONS[icon.name] ?? Wrench;
  return <Icon size={size} strokeWidth={1.8} aria-hidden />;
}

export function TrustTag({ level }: { level: TrustLevel }) {
  return (
    <Tag color={TRUST_COLORS[level]} style={{ marginInlineEnd: 0 }}>
      {TRUST_LABELS[level]}
    </Tag>
  );
}

export function KindTag({ kind }: { kind: ToolKind }) {
  return (
    <Tag color={KIND_COLORS[kind]} style={{ marginInlineEnd: 0 }}>
      {KIND_LABELS[kind]}
    </Tag>
  );
}

export function IconBadge({ icon, size = 48 }: { icon: RegistryIcon; size?: number }) {
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size / 3.4),
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#eef2ff',
        color: '#2f54eb',
        flex: '0 0 auto',
      }}
    >
      <ToolIcon icon={icon} size={Math.round(size * 0.54)} />
    </span>
  );
}
