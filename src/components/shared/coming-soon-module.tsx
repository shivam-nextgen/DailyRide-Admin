import { Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/page-header';

export function ComingSoonModule({
  title,
  description,
  plannedNote,
}: {
  title: string;
  description: string;
  plannedNote: string;
}) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Badge variant="warning">
              <Clock className="h-3 w-3" />
              Coming Soon — Backend API Pending
            </Badge>
          </div>
          <CardTitle className="pt-2">{title} is not yet live</CardTitle>
          <CardDescription>{plannedNote}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          This placeholder page is intentionally shown without mock records so operators always see verified live backend data.
        </CardContent>
      </Card>
    </div>
  );
}
