'use client';

import { ClipboardList, Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { useGarage } from '@/features/garage/garage-provider';
import { JobCardsTable } from '@/features/job-cards/job-cards-table';
import type { StageFilter } from '@/features/job-cards/table';

export function JobCardsView() {
  const { snapshot, setNewJobOpen, can } = useGarage();
  const [stage, setStage] = useState<StageFilter>('active');
  const newJob = can('jobs:manage') && (
    <Button onClick={() => setNewJobOpen(true)}>
      <Plus aria-hidden /> New job card
    </Button>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader
        title="Job cards"
        description="One card for each vehicle visit: the problem, the work and the price."
        actions={newJob}
      />
      <div className="bg-card rounded-lg border">
        {snapshot.jobs.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No job cards yet"
            action={newJob}
            className="py-14"
          >
            Open a job card when a vehicle arrives. It follows the vehicle until you hand it back.
          </EmptyState>
        ) : (
          <JobCardsTable stage={stage} onStageChange={setStage} withCompleted />
        )}
      </div>
    </div>
  );
}
