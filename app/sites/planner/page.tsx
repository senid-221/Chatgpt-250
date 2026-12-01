import type { Metadata } from 'next';
import AutonomousProjectPlanner from '@/components/AutonomousProjectPlanner';

export const metadata: Metadata = {
  title: 'Autonomous Project Planner · Hoziana Studio',
  description: 'Plan, generate starter files and review your next website project with Hoziana AI.',
};

export default function ProjectPlannerPage() {
  return <AutonomousProjectPlanner />;
}
