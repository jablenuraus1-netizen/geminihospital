import React from 'react';
import { CrudModulePage } from '../../components/ui/CrudModule';
import { CRUD_MODULES } from '../../lib/crudSchemas';

export function SpecialtyPage({ endpoint }: { title: string; endpoint: string; subtitle: string }) {
  const cfg = CRUD_MODULES[endpoint];
  if (!cfg) return <div className="p-6 text-sm text-slate-500">Module config not found: {endpoint}</div>;
  return <CrudModulePage title={cfg.title} subtitle={cfg.subtitle} resources={cfg.resources} />;
}
