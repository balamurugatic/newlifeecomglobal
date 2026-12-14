import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { XCircle } from "lucide-react";

const Unsubscribe = () => (
  <div className="min-h-screen flex items-center justify-center px-4 bg-background">
    <Card className="max-w-md w-full">
      <CardContent className="p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-primary">NEWLIFE GLOBAL</h1>
        <XCircle className="w-10 h-10 text-destructive mx-auto" />
        <p>This older unsubscribe link is no longer active.</p>
        <p className="text-sm text-muted-foreground">
          Please use the unsubscribe link in your newest email from NEWLIFE GLOBAL.
        </p>
        <Link to="/" className="text-sm text-primary hover:underline block">Return to home</Link>
      </CardContent>
    </Card>
  </div>
);

export default Unsubscribe;
