import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import WeeklyVoucherPanel from "@/components/voucher/WeeklyVoucherPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { currentWeekStart, fetchVoucherList, fmtMoney, isIsoDate, weekStartOf } from "@/lib/weeklyVoucher";

const AdminWeeklyVouchers = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const member = (params.get("member") || "").trim().toUpperCase();
  const rawWeek = params.get("week");
  const week = isIsoDate(rawWeek) ? weekStartOf(rawWeek) : currentWeekStart();
  const [input, setInput] = useState(member);
  useEffect(() => { setInput(member); }, [member]);

  const openMember = (code: string) => setParams(prev => {
    const p = new URLSearchParams(prev);
    if (code.trim()) p.set("member", code.trim().toUpperCase()); else p.delete("member");
    return p;
  });
  const submit = (e: FormEvent) => { e.preventDefault(); openMember(input); };

  const list = useQuery({
    queryKey: ["weekly-voucher-list", user?.id, week],
    queryFn: () => fetchVoucherList(week),
    enabled: !!user,
  });

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold">Weekly Income Vouchers</h1>
          <p className="text-sm text-muted-foreground">A voucher is prepared for every member and every week from the recorded PV and income.</p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
              <div className="grow sm:grow-0">
                <Label htmlFor="voucher-member">Member ID</Label>
                <Input id="voucher-member" className="sm:w-64" placeholder="e.g. NL258513161126" value={input} onChange={e => setInput(e.target.value)} />
              </div>
              <Button type="submit" disabled={!input.trim()}><Search className="w-4 h-4 mr-1" /> Show voucher</Button>
            </form>
          </CardContent>
        </Card>

        {member
          ? <WeeklyVoucherPanel memberCode={member} />
          : <p className="text-sm text-muted-foreground">Enter a Member ID, or choose a member from this week's list below.</p>}

        <Card>
          <CardContent className="pt-6 space-y-3">
            <h2 className="font-display font-bold text-lg">Members with income in the selected week</h2>
            {list.isLoading && <p className="text-sm text-muted-foreground" role="status">Loading members…</p>}
            {list.isError && <p role="alert" className="text-sm text-destructive">{(list.error as Error).message}</p>}
            {list.data && list.data.length === 0 && <p className="text-sm text-muted-foreground">No income was credited in this week.</p>}
            {list.data && list.data.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted-foreground border-b border-border">
                      <th className="py-2 pr-3 font-medium">Member ID</th><th className="py-2 pr-3 font-medium">Name</th>
                      <th className="py-2 pr-3 font-medium text-right">Net credited (₹)</th><th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {list.data.map(r => (
                      <tr key={r.member_code} className="border-b border-border/60">
                        <td className="py-2 pr-3 font-medium">{r.member_code}</td>
                        <td className="py-2 pr-3">{r.full_name}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{fmtMoney(Number(r.net_amount))}</td>
                        <td className="py-2 text-right">
                          <Button size="sm" variant="outline" aria-label={`View voucher for ${r.member_code}`}
                            onClick={() => { openMember(r.member_code); window.scrollTo({ top: 0, behavior: "smooth" }); }}>View</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminWeeklyVouchers;
