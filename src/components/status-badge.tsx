import { Badge } from "@/components/ui/card";
import { STATUS } from "@/lib/utils";

export const StatusBadge = ({ s }: { s: string }) => <Badge className={STATUS[s]?.color}>{STATUS[s]?.label ?? s}</Badge>;
