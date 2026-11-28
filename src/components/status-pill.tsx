import { isOverdue } from "@/lib/calc";
import { STATUS_LABEL } from "@/lib/labels";
import type { Subscription } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

export function StatusPill({ sub, today }: { sub: Subscription; today: string }) {
  if (isOverdue(sub, today)) return <Badge variant="destructive">Sin renovar</Badge>;
  if (sub.status === "active") return <Badge>Activa</Badge>;
  if (sub.status === "paused") {
    return (
      <Badge variant="outline" className="border-amber-700/30 text-amber-800">
        Pausada
      </Badge>
    );
  }
  return <Badge variant="secondary">{STATUS_LABEL[sub.status]}</Badge>;
}
