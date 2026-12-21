import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TodoApp, { type TodoItem, type TodoList } from '@/components/TodoApp';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [{ data: lists }, { data: items }] = await Promise.all([
    supabase
      .from('lists')
      .select('id, name, created_at')
      .order('created_at', { ascending: true }),
    supabase
      .from('items')
      .select('id, list_id, title, is_done, created_at')
      .order('created_at', { ascending: true }),
  ]);

  return (
    <TodoApp
      userId={user.id}
      userEmail={user.email ?? 'Signed-in user'}
      initialLists={(lists ?? []) as TodoList[]}
      initialItems={(items ?? []) as TodoItem[]}
    />
  );
}
