import { useState } from "react";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { HeadphonesIcon, Send, MessageSquare } from "lucide-react";

const UserSupport = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      toast({ title: "Missing fields", description: "Please fill in subject and message.", variant: "destructive" });
      return;
    }
    setLoading(true);
    // For now, open WhatsApp with the support message
    const text = `Support Request\n\nSubject: ${subject}\nMessage: ${message}\n\nFrom: ${user?.email}`;
    window.open(`https://wa.me/919087843077?text=${encodeURIComponent(text)}`, "_blank");
    setLoading(false);
    setSubject("");
    setMessage("");
    toast({ title: "Support request sent!", description: "We'll get back to you soon." });
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground">Support</h1>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <HeadphonesIcon className="w-5 h-5 text-primary" /> Raise a Support Ticket
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Subject</Label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="What do you need help with?"
                  maxLength={200}
                />
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your issue in detail..."
                  rows={5}
                  maxLength={1000}
                />
              </div>
              <Button type="submit" disabled={loading} className="btn-gold rounded-xl">
                <Send className="w-4 h-4 mr-2" /> {loading ? "Sending..." : "Send via WhatsApp"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-8 text-center">
            <MessageSquare className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">Your support history will appear here.</p>
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserSupport;
