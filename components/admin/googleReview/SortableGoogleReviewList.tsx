"use client";

import type { ReactNode } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { GoogleReview } from "@/app/types/googleReview";

interface SortableGoogleReviewListProps {
  reviews: GoogleReview[];
  onReorder: (reviews: GoogleReview[]) => void;
  children: ReactNode;
}

// Drag-and-drop around the Google review list. Rendered only when there are reviews, so
// the table's empty state does not call these hooks (same as the video list).
export function SortableGoogleReviewList({
  reviews,
  onReorder,
  children,
}: SortableGoogleReviewListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6, // Prevents accidental dragging when clicking buttons or toggling a switch
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = reviews.findIndex((item) => item.id === active.id);
      const newIndex = reviews.findIndex((item) => item.id === over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        onReorder(arrayMove(reviews, oldIndex, newIndex));
      }
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={reviews.map((r) => r.id)}
        strategy={verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
    </DndContext>
  );
}
