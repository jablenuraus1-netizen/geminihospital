import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { CrudModulePage } from '../../components/ui/CrudModule';
import { CRUD_MODULES } from '../../lib/crudSchemas';
import { SmartDataView } from '../../components/ui/SmartDataView';

export function EnterprisePage({ title, endpoint, subtitle }: {
  title: string; endpoint: string; subtitle: string; pdfAction?: unknown;
}) {
  const cfg = CRUD_MODULES[endpoint];
  if (cfg) {
    return <CrudModulePage title={cfg.title} subtitle={cfg.subtitle} resources={cfg.resources} />;
  }
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['enterprise', endpoint],
    queryFn: () => apiFetch<unknown>(`/enterprise/${endpoint}`),
  });
  return (
    <SmartDataView
      title={title}
      subtitle={subtitle}
      data={data}
      isLoading={isLoading}
      isError={isError}
      onRefresh={() => { refetch(); }}
      badgeLabel="Enterprise"
    />
  );
}
