import Link from "next/link";
import { BrainCardMark } from "@/components/brain/brain-card-mark";
import { EmotionProjectPreview } from "@/components/emotions/emotion-project-preview";
import emotionStyles from "@/components/emotions/emotion-project-preview.module.css";
import type { Project } from "@/lib/projects";

export function ProjectCard({ project, variant = "list" }: { project: Project; variant?: "list" | "grid" }) {
  return (
    <Link className={`project-card ${project.color} project-card-${variant}`} href={project.href ?? `/proyectos/${project.slug}`}>
      {project.visual === "brain" && <span className="project-card-visual"><BrainCardMark /></span>}
      {project.visual === "emotions" && <EmotionProjectPreview />}
      <span className="project-number">{project.number}</span>
      <div>
        {project.actionLabel && <span className={emotionStyles.category}>{project.area}</span>}
        <h3>{project.title}</h3>
        <p>{project.text}</p>
        {project.actionLabel && <span className={emotionStyles.action}>{project.actionLabel}</span>}
      </div>
      <span className="status">{project.status}</span>
      <span className="arrow" aria-hidden="true">↗</span>
    </Link>
  );
}
