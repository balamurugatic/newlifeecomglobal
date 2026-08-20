import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, HelpCircle, CheckCircle, XCircle } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import logo from "@/assets/logo.png";

type QuizQuestion = {
  id: string;
  quiz_id: string;
  question: string;
  options: unknown;
  sort_order: number;
};

const TrainingQuizzes = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<Tables<"quizzes">[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<Tables<"quizzes"> | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [results, setResults] = useState<Record<string, { is_correct: boolean; correct_option: string | null }>>({});

  useEffect(() => {
    if (!loading && !user) navigate("/training/login");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase.from("quizzes").select("*").order("created_at", { ascending: false })
      .then(({ data }) => setQuizzes(data || []));
  }, [user]);

  const startQuiz = async (quiz: Tables<"quizzes">) => {
    setActiveQuiz(quiz);
    setAnswers({});
    setResults({});
    setSubmitted(false);
    const { data } = await (supabase as any).rpc("get_quiz_questions", { p_quiz_id: quiz.id });
    setQuestions((data as QuizQuestion[]) || []);
  };

  const submitQuiz = async () => {
    if (!activeQuiz) return;
    const { data, error } = await (supabase as any).rpc("submit_quiz_attempt", {
      p_quiz_id: activeQuiz.id,
      p_answers: answers,
    });
    if (error || !data || (data as any).error) return;
    const payload = data as { score: number; total: number; details: Array<{ question_id: string; is_correct: boolean; correct_option: string | null }> };
    const map: Record<string, { is_correct: boolean; correct_option: string | null }> = {};
    (payload.details || []).forEach((d) => {
      map[d.question_id] = { is_correct: d.is_correct, correct_option: d.correct_option };
    });
    setResults(map);
    setScore({ correct: payload.score, total: payload.total });
    setSubmitted(true);
  };


  if (loading || !user) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground py-3 px-6 shadow-lg sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Link to="/training/dashboard">
            <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-primary-foreground/10">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <img src={logo} alt="NEWLIFE" className="h-8 w-auto brightness-200" />
          <span className="font-display font-bold">Quizzes</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-6">
        {!activeQuiz ? (
          <>
            {quizzes.length === 0 ? (
              <div className="text-center py-20 text-muted-foreground">No quizzes available yet.</div>
            ) : (
              <div className="space-y-4">
                {quizzes.map((q) => (
                  <div key={q.id} className="glass-card p-5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <HelpCircle className="w-6 h-6 text-primary" />
                      <div>
                        <h3 className="font-semibold">{q.title}</h3>
                        <span className="text-xs text-muted-foreground capitalize">{q.category}</span>
                      </div>
                    </div>
                    <Button size="sm" className="rounded-full" onClick={() => startQuiz(q)}>Start</Button>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : submitted ? (
          <div className="glass-card p-8 text-center">
            <h2 className="font-display text-2xl font-bold mb-4">Quiz Complete!</h2>
            <div className="text-5xl font-bold text-primary mb-2">{score.correct}/{score.total}</div>
            <p className="text-muted-foreground mb-6">
              {score.correct === score.total ? "Perfect score! 🎉" : score.correct >= score.total / 2 ? "Good job! 👍" : "Keep learning! 📚"}
            </p>
            <div className="space-y-3 text-left max-w-lg mx-auto mb-6">
              {questions.map((q, i) => {
                const isCorrect = results[q.id]?.is_correct ?? false;
                return (
                  <div key={q.id} className={`p-3 rounded-lg border ${isCorrect ? "border-green-300 bg-green-50" : "border-red-300 bg-red-50"}`}>
                    <div className="flex items-start gap-2">
                      {isCorrect ? <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" /> : <XCircle className="w-4 h-4 text-red-600 mt-0.5" />}
                      <div>
                        <p className="text-sm font-medium">{i + 1}. {q.question}</p>
                        {!isCorrect && results[q.id]?.correct_option != null && (
                          <p className="text-xs text-green-700 mt-1">
                            Correct: {results[q.id].correct_option}
                          </p>
                        )}

                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <Button onClick={() => setActiveQuiz(null)} className="rounded-full">Back to Quizzes</Button>
          </div>
        ) : (
          <div className="space-y-6">
            <h2 className="font-display text-xl font-bold">{activeQuiz.title}</h2>
            {questions.map((q, i) => (
              <div key={q.id} className="glass-card p-5">
                <p className="font-medium mb-3">{i + 1}. {q.question}</p>
                <div className="space-y-2">
                  {(q.options as string[]).map((opt, oi) => (
                    <button
                      key={oi}
                      onClick={() => setAnswers({ ...answers, [q.id]: oi })}
                      className={`w-full text-left p-3 rounded-lg border transition-all text-sm ${
                        answers[q.id] === oi ? "border-primary bg-primary/10 font-medium" : "border-border hover:border-primary/30"
                      }`}
                    >
                      {String.fromCharCode(65 + oi)}. {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <Button
              onClick={submitQuiz}
              className="w-full btn-gold rounded-full"
              disabled={Object.keys(answers).length < questions.length}
            >
              Submit Quiz
            </Button>
          </div>
        )}
      </main>
    </div>
  );
};

export default TrainingQuizzes;
