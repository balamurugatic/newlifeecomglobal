import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Trash2, Plus, Sparkles } from "lucide-react";

interface Quote {
  id: string;
  quote_text: string;
  tag: string;
  active: boolean;
}

interface Festival {
  id: string;
  name: string;
  theme: string;
  greeting_title: string;
  greeting_message: string;
  start_date: string;
  end_date: string;
  cta_text: string | null;
  cta_link: string | null;
  active: boolean;
}

const themes = [
  { value: "diwali", label: "Diwali 🪔" },
  { value: "newyear", label: "New Year 🎆" },
  { value: "ramzan", label: "Ramzan / Eid 🌙" },
  { value: "pongal", label: "Pongal 🌾" },
  { value: "christmas", label: "Christmas 🎄" },
  { value: "independence", label: "Independence Day 🇮🇳" },
  { value: "default", label: "Generic ✨" },
];

const AdminPopups = () => {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [festivals, setFestivals] = useState<Festival[]>([]);
  const [newQuote, setNewQuote] = useState({ quote_text: "", tag: "Stay Positive" });
  const [newFest, setNewFest] = useState<Partial<Festival>>({
    name: "", theme: "diwali", greeting_title: "", greeting_message: "",
    start_date: "", end_date: "", cta_text: "Celebrate & Grow with Us", cta_link: "/leads",
  });

  const load = async () => {
    const [{ data: q }, { data: f }] = await Promise.all([
      supabase.from("daily_quotes").select("*").order("created_at", { ascending: false }),
      supabase.from("festival_greetings").select("*").order("start_date", { ascending: false }),
    ]);
    if (q) setQuotes(q as Quote[]);
    if (f) setFestivals(f as Festival[]);
  };

  useEffect(() => { load(); }, []);

  const addQuote = async () => {
    if (!newQuote.quote_text.trim()) return toast.error("Quote text required");
    const { error } = await supabase.from("daily_quotes").insert(newQuote);
    if (error) return toast.error(error.message);
    toast.success("Quote added");
    setNewQuote({ quote_text: "", tag: "Stay Positive" });
    load();
  };

  const toggleQuote = async (id: string, active: boolean) => {
    await supabase.from("daily_quotes").update({ active }).eq("id", id);
    load();
  };

  const deleteQuote = async (id: string) => {
    await supabase.from("daily_quotes").delete().eq("id", id);
    toast.success("Deleted");
    load();
  };

  const addFestival = async () => {
    if (!newFest.name || !newFest.greeting_title || !newFest.start_date || !newFest.end_date) {
      return toast.error("Fill all required fields");
    }
    const { error } = await supabase.from("festival_greetings").insert(newFest as any);
    if (error) return toast.error(error.message);
    toast.success("Festival greeting added");
    setNewFest({ name: "", theme: "diwali", greeting_title: "", greeting_message: "", start_date: "", end_date: "", cta_text: "Celebrate & Grow with Us", cta_link: "/leads" });
    load();
  };

  const toggleFest = async (id: string, active: boolean) => {
    await supabase.from("festival_greetings").update({ active }).eq("id", id);
    load();
  };

  const deleteFest = async (id: string) => {
    await supabase.from("festival_greetings").delete().eq("id", id);
    toast.success("Deleted");
    load();
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Sparkles className="w-7 h-7 text-primary" />
          <div>
            <h1 className="text-3xl font-bold">Daily Popups</h1>
            <p className="text-muted-foreground text-sm">Manage motivational quotes and festival greetings</p>
          </div>
        </div>

        <Tabs defaultValue="quotes">
          <TabsList>
            <TabsTrigger value="quotes">Daily Quotes ({quotes.length})</TabsTrigger>
            <TabsTrigger value="festivals">Festival Greetings ({festivals.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="quotes" className="space-y-4 mt-4">
            <Card>
              <CardHeader><CardTitle>Add New Quote</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label>Quote Text</Label>
                  <Textarea value={newQuote.quote_text} onChange={e => setNewQuote({ ...newQuote, quote_text: e.target.value })} placeholder="Your growth begins the moment you decide to start." />
                </div>
                <div>
                  <Label>Tag</Label>
                  <Input value={newQuote.tag} onChange={e => setNewQuote({ ...newQuote, tag: e.target.value })} placeholder="Stay Positive" />
                </div>
                <Button onClick={addQuote}><Plus className="w-4 h-4 mr-1" /> Add Quote</Button>
              </CardContent>
            </Card>

            <div className="space-y-3">
              {quotes.map(q => (
                <Card key={q.id}>
                  <CardContent className="p-4 flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="text-xs uppercase tracking-wide text-primary font-semibold mb-1">{q.tag}</div>
                      <p className="text-foreground">{q.quote_text}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={q.active} onCheckedChange={v => toggleQuote(q.id, v)} />
                      <Button variant="ghost" size="icon" onClick={() => deleteQuote(q.id)}><Trash2 className="w-4 h-4" /></Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="festivals" className="space-y-4 mt-4">
            <Card>
              <CardHeader><CardTitle>Add Festival Greeting</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Festival Name</Label>
                    <Input value={newFest.name || ""} onChange={e => setNewFest({ ...newFest, name: e.target.value })} placeholder="Diwali 2025" />
                  </div>
                  <div>
                    <Label>Theme</Label>
                    <Select value={newFest.theme} onValueChange={v => setNewFest({ ...newFest, theme: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {themes.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Greeting Title</Label>
                  <Input value={newFest.greeting_title || ""} onChange={e => setNewFest({ ...newFest, greeting_title: e.target.value })} placeholder="Happy Diwali!" />
                </div>
                <div>
                  <Label>Greeting Message</Label>
                  <Textarea value={newFest.greeting_message || ""} onChange={e => setNewFest({ ...newFest, greeting_message: e.target.value })} placeholder="May this festival of lights illuminate your path to success." />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Start Date</Label>
                    <Input type="date" value={newFest.start_date || ""} onChange={e => setNewFest({ ...newFest, start_date: e.target.value })} />
                  </div>
                  <div>
                    <Label>End Date</Label>
                    <Input type="date" value={newFest.end_date || ""} onChange={e => setNewFest({ ...newFest, end_date: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>CTA Text</Label>
                    <Input value={newFest.cta_text || ""} onChange={e => setNewFest({ ...newFest, cta_text: e.target.value })} />
                  </div>
                  <div>
                    <Label>CTA Link</Label>
                    <Input value={newFest.cta_link || ""} onChange={e => setNewFest({ ...newFest, cta_link: e.target.value })} placeholder="/leads" />
                  </div>
                </div>
                <Button onClick={addFestival}><Plus className="w-4 h-4 mr-1" /> Add Festival</Button>
              </CardContent>
            </Card>

            <div className="space-y-3">
              {festivals.map(f => (
                <Card key={f.id}>
                  <CardContent className="p-4 flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs uppercase tracking-wide text-primary font-semibold">{f.theme}</span>
                        <span className="text-xs text-muted-foreground">{f.start_date} → {f.end_date}</span>
                      </div>
                      <p className="font-semibold">{f.greeting_title}</p>
                      <p className="text-sm text-muted-foreground">{f.greeting_message}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={f.active} onCheckedChange={v => toggleFest(f.id, v)} />
                      <Button variant="ghost" size="icon" onClick={() => deleteFest(f.id)}><Trash2 className="w-4 h-4" /></Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
};

export default AdminPopups;
