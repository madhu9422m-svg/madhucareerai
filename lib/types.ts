export type Job = {
  id: string;
  company: string;
  title: string;
  location: string;
  work_mode: string | null;
  salary_min_lpa: number | null;
  salary_max_lpa: number | null;
  salary_label: string | null;
  experience_label: string | null;
  source: string | null;
  source_url: string;
  posted_at: string | null;
  client_name: string | null;
  description: string | null;
  match_score: number | null;
  status: string;
};
