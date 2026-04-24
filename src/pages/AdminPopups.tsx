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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Trash2, Plus, Sparkles, Eye, BarChart3 } from "lucide-react";

interface Quote {
  id: string;
  quote_text: string;
  quote_text_ta: string | null;
  tag: string;
  tag_ta: string | null;
  active: boolean;
}

interface Festival {
  id: string;
  name: string;
  theme: string;
  greeting_title: string;
  greeting_title_ta: string | null;
  greeting_message: string;
  greeting_message_ta: string | null;
  start_date: string;
  end_date: string;
  cta_text: string | null;
  cta_text_ta: string | null;
  cta_link: string | null;
  icon: string | null;
  countdown_days: number;
  active: boolean;
}

const themes = [
  { value: "diwali", label: "Diwali 🪔", bg: "from-amber-500 via-orange-500 to-yellow-400", icon: "🪔" },
  { value: "newyear", label: "New Year 🎆", bg: "from-indigo-600 via-purple-600 to-pink-500", icon: "🎆" },
  { value: "ramzan", label: "Ramzan / Eid 🌙", bg: "from-emerald-600 via-teal-600 to-green-500", icon: "🌙" },
  { value: "pongal", label: "Pongal 🌾", bg: "from-yellow-500 via-amber-500 to-orange-400", icon: "🌾" },
  { value: "christmas", label: "Christmas 🎄", bg: "from-red-600 via-rose-600 to-emerald-600", icon: "🎄" },
  { value: "independence", label: "Independence Day 🇮🇳", bg: "from-orange-500 via-white to-green-600", icon: "🇮🇳" },
  { value: "default", label: "Generic ✨", bg: "from-blue-600 via-purple-600 to-amber-400", icon: "✨" },
];

const AdminPopups = () => {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [festivals, setFestivals] = useState<Festival[]>([]);
  const [analytics, setAnalytics] = useState<{ popup_id: string; views: number; clicks: number; title: string }[]>([]);

  const [newQuote, setNewQuote] = useState({ quote_text: "", quote_text_ta: "", tag: "Stay Positive", tag_ta: "" });
  const [newFest, setNewFest] = useState<Partial<Festival>>({
    name: "", theme: "diwali", greeting_title: "", greeting_title_ta: "",
    greeting_message: "", greeting_message_ta: "", start_date: "", end_date: "",
    cta_text: "Celebrate & Grow with Us", cta_text_ta: "எங்களுடன் கொண்டாடுங்கள்",
    cta_link: "/leads", icon: "🪔", countdown_days: 3,
  });
  const [preview, setPreview] = useState<{ type: "quote" | "festival"; data: any } | null>(null);
  const [previewLang, setPreviewLang] = useState<"en" | "ta">("en");

  const load = async () => {
    const [{ data: q }, { data: f }, { data: a }] = await Promise.all([
      supabase.from("daily_quotes").select("*").order("created_at", { ascending: false }),
      supabase.from("festival_greetings").select("*").order("start_date", { ascending: false }),
      supabase.from("popup_analytics").select("popup_id, event_type"),
    ]);
    if (q) setQuotes(q as Quote[]);
    if (f) setFestivals(f as Festival[]);
    if (a) {
      const map = new Map<string, { views: number; clicks: number }>();
      a.forEach((row: any) => {
        if (!row.popup_id) return;
        const m = map.get(row.popup_id) || { views: 0, clicks: 0 };
        if (row.event_type === "view") m.views++;
        if (row.event_type === "click") m.clicks++;
        map.set(row.popup_id, m);
      });
      const all = [...(q || []), ...(f || [])] as any[];
      const result = Array.from(map.entries()).map(([id, stats]) => {
        const item = all.find(x => x.id === id);
        return {
          popup_id: id,
          ...stats,
          title: item?.greeting_title || item?.quote_text?.slice(0, 50) || "Unknown",
        };
      }).sort((a, b) => b.views - a.views);
      setAnalytics(result);
    }
  };

  useEffect(() => { load(); }, []);

  const addQuote = async () => {
    if (!newQuote.quote_text.trim()) return toast.error("Quote text required");
    const { error } = await supabase.from("daily_quotes").insert(newQuote);
    if (error) return toast.error(error.message);
    toast.success("Quote added");
    setNewQuote({ quote_text: "", quote_text_ta: "", tag: "Stay Positive", tag_ta: "" });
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
    setNewFest({
      name: "", theme: "diwali", greeting_title: "", greeting_title_ta: "",
      greeting_message: "", greeting_message_ta: "", start_date: "", end_date: "",
      cta_text: "Celebrate & Grow with Us", cta_text_ta: "எங்களுடன் கொண்டாடுங்கள்",
      cta_link: "/leads", icon: "🪔", countdown_days: 3,
    });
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

  const themeBg = (theme: string) => themes.find(t => t.value === theme)?.bg || themes[0].bg;

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Sparkles className="w-7 h-7 text-primary" />
          <div>
            <h1 className="text-3xl font-bold">Daily Popups</h1>
            <p className="text-muted-foreground text-sm">Manage motivational quotes, festival greetings & view analytics</p>
          </div>
        </div>

        <Tabs defaultValue="quotes">
          <TabsList>
            <TabsTrigger value="quotes">Quotes ({quotes.length})</TabsTrigger>
            <TabsTrigger value="festivals">Festivals ({festivals.length})</TabsTrigger>
            <TabsTrigger value="analytics"><BarChart3 className="w-4 h-4 mr-1" /> Analytics</TabsTrigger>
          </TabsList>

          {/* QUOTES */}
          <TabsContent value="quotes" className="space-y-4 mt-4">
            <Card>
              <CardHeader><CardTitle>Add New Quote</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid md:grid-cols-2 gap-3">
                  <div>
                    <Label>Quote (English)</Label>
                    <Textarea value={newQuote.quote_text} onChange={e => setNewQuote({ ...newQuote, quote_text: e.target.value })} placeholder="Your growth begins the moment you decide to start." />
                  </div>
                  <div>
                    <Label>Quote (Tamil)</Label>
                    <Textarea value={newQuote.quote_text_ta} onChange={e => setNewQuote({ ...newQuote, quote_text_ta: e.target.value })} placeholder="உங்கள் வளர்ச்சி இன்றே தொடங்குகிறது." />
                  </div>
                  <div>
                    <Label>Tag (English)</Label>
                    <Input value={newQuote.tag} onChange={e => setNewQuote({ ...newQuote, tag: e.target.value })} placeholder="Stay Positive" />
                  </div>
                  <div>
                    <Label>Tag (Tamil)</Label>
                    <Input value={newQuote.tag_ta} onChange={e => setNewQuote({ ...newQuote, tag_ta: e.target.value })} placeholder="நம்பிக்கையுடன் இருங்கள்" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={addQuote}><Plus className="w-4 h-4 mr-1" /> Add Quote</Button>
                  <Button variant="outline" onClick={() => setPreview({ type: "quote", data: newQuote })}>
                    <Eye className="w-4 h-4 mr-1" /> Preview
                  </Button>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-2">
              {quotes.map(q => (
                <Card key={q.id}>
                  <CardContent className="p-4 flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="text-xs uppercase tracking-wide text-primary font-semibold mb-1">{q.tag}{q.tag_ta && ` / ${q.tag_ta}`}</div>
                      <p className="text-foreground">{q.quote_text}</p>
                      {q.quote_text_ta && <p className="text-sm text-muted-foreground mt-1">{q.quote_text_ta}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" onClick={() => setPreview({ type: "quote", data: q })}><Eye className="w-4 h-4" /></Button>
                      <Switch checked={q.active} onCheckedChange={v => toggleQuote(q.id, v)} />
                      <Button variant="ghost" size="icon" onClick={() => deleteQuote(q.id)}><Trash2 className="w-4 h-4" /></Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* FESTIVALS */}
          <TabsContent value="festivals" className="space-y-4 mt-4">
            <Card>
              <CardHeader><CardTitle>Add Festival Greeting</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid md:grid-cols-3 gap-3">
                  <div>
                    <Label>Festival Name</Label>
                    <Input value={newFest.name || ""} onChange={e => setNewFest({ ...newFest, name: e.target.value })} placeholder="Diwali 2025" />
                  </div>
                  <div>
                    <Label>Theme</Label>
                    <Select value={newFest.theme} onValueChange={v => {
                      const t = themes.find(x => x.value === v);
                      setNewFest({ ...newFest, theme: v, icon: t?.icon || "✨" });
                    }}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {themes.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Icon (emoji)</Label>
                    <Input value={newFest.icon || ""} onChange={e => setNewFest({ ...newFest, icon: e.target.value })} placeholder="🪔" />
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-3">
                  <div>
                    <Label>Title (English)</Label>
                    <Input value={newFest.greeting_title || ""} onChange={e => setNewFest({ ...newFest, greeting_title: e.target.value })} placeholder="Happy Diwali!" />
                  </div>
                  <div>
                    <Label>Title (Tamil)</Label>
                    <Input value={newFest.greeting_title_ta || ""} onChange={e => setNewFest({ ...newFest, greeting_title_ta: e.target.value })} placeholder="தீபாவளி வாழ்த்துக்கள்!" />
                  </div>
                  <div>
                    <Label>Message (English)</Label>
                    <Textarea value={newFest.greeting_message || ""} onChange={e => setNewFest({ ...newFest, greeting_message: e.target.value })} placeholder="May the festival of lights illuminate your path to success." />
                  </div>
                  <div>
                    <Label>Message (Tamil)</Label>
                    <Textarea value={newFest.greeting_message_ta || ""} onChange={e => setNewFest({ ...newFest, greeting_message_ta: e.target.value })} placeholder="இந்த தீபாவளி உங்கள் வாழ்க்கையில் வெற்றி வெளிச்சம் தரட்டும்." />
                  </div>
                </div>
                <div className="grid md:grid-cols-3 gap-3">
                  <div>
                    <Label>Start Date</Label>
                    <Input type="date" value={newFest.start_date || ""} onChange={e => setNewFest({ ...newFest, start_date: e.target.value })} />
                  </div>
                  <div>
                    <Label>End Date</Label>
                    <Input type="date" value={newFest.end_date || ""} onChange={e => setNewFest({ ...newFest, end_date: e.target.value })} />
                  </div>
                  <div>
                    <Label>Countdown Days Before</Label>
                    <Input type="number" min={0} max={30} value={newFest.countdown_days ?? 3} onChange={e => setNewFest({ ...newFest, countdown_days: parseInt(e.target.value) || 0 })} />
                  </div>
                </div>
                <div className="grid md:grid-cols-3 gap-3">
                  <div>
                    <Label>CTA (English)</Label>
                    <Input value={newFest.cta_text || ""} onChange={e => setNewFest({ ...newFest, cta_text: e.target.value })} />
                  </div>
                  <div>
                    <Label>CTA (Tamil)</Label>
                    <Input value={newFest.cta_text_ta || ""} onChange={e => setNewFest({ ...newFest, cta_text_ta: e.target.value })} />
                  </div>
                  <div>
                    <Label>CTA Link</Label>
                    <Input value={newFest.cta_link || ""} onChange={e => setNewFest({ ...newFest, cta_link: e.target.value })} placeholder="/leads" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={addFestival}><Plus className="w-4 h-4 mr-1" /> Add Festival</Button>
                  <Button variant="outline" onClick={() => setPreview({ type: "festival", data: newFest })}>
                    <Eye className="w-4 h-4 mr-1" /> Preview
                  </Button>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-2">
              {festivals.map(f => (
                <Card key={f.id}>
                  <CardContent className="p-4 flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-2xl">{f.icon || "✨"}</span>
                        <span className="text-xs uppercase tracking-wide text-primary font-semibold">{f.name} • {f.theme}</span>
                        <span className="text-xs text-muted-foreground">{f.start_date} → {f.end_date}</span>
                        <span className="text-xs text-muted-foreground">• countdown {f.countdown_days}d</span>
                      </div>
                      <p className="font-semibold">{f.greeting_title}</p>
                      <p className="text-sm text-muted-foreground">{f.greeting_message}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" onClick={() => setPreview({ type: "festival", data: f })}><Eye className="w-4 h-4" /></Button>
                      <Switch checked={f.active} onCheckedChange={v => toggleFest(f.id, v)} />
                      <Button variant="ghost" size="icon" onClick={() => deleteFest(f.id)}><Trash2 className="w-4 h-4" /></Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ANALYTICS */}
          <TabsContent value="analytics" className="space-y-3 mt-4">
            <Card>
              <CardHeader><CardTitle>Popup Performance</CardTitle></CardHeader>
              <CardContent>
                {analytics.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No analytics yet. Data appears once popups are shown.</p>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-12 gap-2 text-xs font-semibold text-muted-foreground border-b pb-2">
                      <div className="col-span-7">Popup</div>
                      <div className="col-span-2 text-right">Views</div>
                      <div className="col-span-2 text-right">Clicks</div>
                      <div className="col-span-1 text-right">CTR</div>
                    </div>
                    {analytics.map(a => (
                      <div key={a.popup_id} className="grid grid-cols-12 gap-2 text-sm py-2 border-b border-border/50">
                        <div className="col-span-7 truncate">{a.title}</div>
                        <div className="col-span-2 text-right font-mono">{a.views}</div>
                        <div className="col-span-2 text-right font-mono">{a.clicks}</div>
                        <div className="col-span-1 text-right font-mono text-primary">
                          {a.views > 0 ? `${Math.round((a.clicks / a.views) * 100)}%` : "—"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* PREVIEW DIALOG */}
        <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
          <DialogContent className="max-w-md p-0 border-0 bg-transparent shadow-none">
            <DialogHeader className="sr-only"><DialogTitle>Preview</DialogTitle></DialogHeader>
            {preview && (
              <div className="space-y-3">
                <div className="flex justify-center gap-2">
                  <Button size="sm" variant={previewLang === "en" ? "default" : "outline"} onClick={() => setPreviewLang("en")}>EN</Button>
                  <Button size="sm" variant={previewLang === "ta" ? "default" : "outline"} onClick={() => setPreviewLang("ta")}>தமிழ்</Button>
                </div>
                <div className={`rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-br ${
                  preview.type === "festival" ? themeBg(preview.data.theme || "default") : "from-blue-600 via-purple-600 to-amber-400"
                } p-7 text-center text-white relative`}>
                  <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/20 blur-2xl" />
                  <div className="text-6xl mb-4">{preview.type === "festival" ? (preview.data.icon || "✨") : "✨"}</div>
                  {preview.type === "festival" ? (
                    <>
                      <div className="inline-block px-3 py-1 rounded-full bg-white/25 text-xs font-bold mb-3">{preview.data.name || "Festival"}</div>
                      <h2 className="text-2xl font-bold mb-2">
                        {(previewLang === "ta" ? preview.data.greeting_title_ta : preview.data.greeting_title) || "Title"}
                      </h2>
                      <p className="text-sm opacity-95 mb-5">
                        {(previewLang === "ta" ? preview.data.greeting_message_ta : preview.data.greeting_message) || "Message"}
                      </p>
                      <Button className="bg-white text-foreground hover:bg-white/90 rounded-full">
                        {(previewLang === "ta" ? preview.data.cta_text_ta : preview.data.cta_text) || "Celebrate & Grow"}
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="inline-block px-3 py-1 rounded-full bg-white/25 text-xs font-bold mb-3">
                        {(previewLang === "ta" ? preview.data.tag_ta : preview.data.tag) || "Stay Positive"}
                      </div>
                      <p className="text-xl font-bold mb-5">
                        "{(previewLang === "ta" ? preview.data.quote_text_ta : preview.data.quote_text) || "Your quote here"}"
                      </p>
                      <Button className="bg-white text-foreground hover:bg-white/90 rounded-full">
                        {previewLang === "ta" ? "இன்றே வளர்ச்சியை தொடங்குங்கள்" : "Start Your Growth Today"}
                      </Button>
                    </>
                  )}
                  <div className="mt-5 pt-4 border-t border-white/25 text-xs">
                    <div className="font-bold">NEWLIFE E-COMMERCE</div>
                    <div className="opacity-90 italic">{previewLang === "ta" ? "உங்கள் வளர்ச்சியே எங்கள் நோக்கம்" : "Your Growth Is Our Mission"}</div>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default AdminPopups;
