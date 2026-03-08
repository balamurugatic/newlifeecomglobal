import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BookOpen, GraduationCap, Users, Award, Video } from "lucide-react";
import logo from "@/assets/logo.png";

const categories = [
  { icon: BookOpen, label: "Beginner Training", slug: "beginner", desc: "Start your NEWLIFE journey here" },
  { icon: Video, label: "Product Training", slug: "product", desc: "Learn about our premium products" },
  { icon: Users, label: "Business Training", slug: "business", desc: "Build and grow your network" },
  { icon: Award, label: "Leadership Training", slug: "leadership", desc: "Develop leadership skills" },
  { icon: GraduationCap, label: "Meeting Training", slug: "meeting", desc: "Master presentation & meetings" },
];

const TrainingHome = () => (
  <div className="min-h-screen bg-background">
    {/* Header */}
    <header className="bg-primary text-primary-foreground py-4 px-6 shadow-lg">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <Link to="/training" className="flex items-center gap-3">
          <img src={logo} alt="NEWLIFE" className="h-10 w-auto brightness-200" />
          <span className="font-display font-bold text-lg hidden sm:block">Training Portal</span>
        </Link>
        <div className="flex gap-2">
          <Link to="/training/login">
            <Button variant="outline" size="sm" className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10">
              Login
            </Button>
          </Link>
        </div>
      </div>
    </header>

    {/* Hero */}
    <section className="section-padding text-center max-w-4xl mx-auto">
      <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-4">
        NEWLIFE <span className="text-primary">Training Portal</span>
      </h1>
      <p className="text-muted-foreground text-lg mb-8 max-w-2xl mx-auto">
        Welcome to NEWLIFE GLOBAL E-COMMERCE official training platform. Learn, grow and succeed with our structured training system.
      </p>
      <div className="flex flex-wrap gap-4 justify-center">
        <Link to="/training/login">
          <Button size="lg" className="btn-gold rounded-full text-base px-8">
            Login
          </Button>
        </Link>
        <Link to="/training/login">
          <Button size="lg" className="rounded-full text-base px-8">
            Start Training
          </Button>
        </Link>
      </div>
    </section>

    {/* Categories Preview */}
    <section className="section-padding bg-secondary/50">
      <div className="max-w-6xl mx-auto">
        <h2 className="font-display text-3xl font-bold text-center mb-10">Training Categories</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((c) => (
            <div key={c.slug} className="glass-card p-6 text-center hover:shadow-xl transition-shadow">
              <c.icon className="w-12 h-12 text-primary mx-auto mb-4" />
              <h3 className="font-display font-semibold text-lg mb-2">{c.label}</h3>
              <p className="text-muted-foreground text-sm">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* Footer */}
    <footer className="bg-primary text-primary-foreground py-6 text-center text-sm">
      <p>© {new Date().getFullYear()} NEWLIFE GLOBAL E-COMMERCE PVT LTD. All rights reserved.</p>
    </footer>
  </div>
);

export default TrainingHome;
