import type { SupabaseClient } from '@supabase/supabase-js';

export const DEMO_EMAIL = 'demo@formulax-warmup.app';
export const DEMO_PASSWORD = 'FormulaXDemo2026!';

export async function signInOrSeedDemo(
  supabase: SupabaseClient
): Promise<string | null> {
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });

  if (!signInError) {
    return null;
  }

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });

  if (signUpError) {
    return signUpError.message;
  }

  if (signUpData.user) {
    const { data: existingLists } = await supabase
      .from('lists')
      .select('id')
      .limit(1);

    if (!existingLists || existingLists.length === 0) {
      const { data: createdLists } = await supabase
        .from('lists')
        .insert([
          { name: 'ATF Challenge Sprint', user_id: signUpData.user.id },
          { name: 'Personal Tasks', user_id: signUpData.user.id },
        ])
        .select('id, name');

      if (createdLists && createdLists.length >= 2) {
        const sprintList =
          createdLists.find((l) => l.name === 'ATF Challenge Sprint') ??
          createdLists[0];
        const personalList =
          createdLists.find((l) => l.name === 'Personal Tasks') ??
          createdLists[1];

        await supabase.from('items').insert([
          {
            list_id: sprintList.id,
            user_id: signUpData.user.id,
            title: 'Configure Supabase tables with Row-Level Security',
            is_done: true,
          },
          {
            list_id: sprintList.id,
            user_id: signUpData.user.id,
            title: 'Deploy warmup app to Vercel over HTTPS',
            is_done: true,
          },
          {
            list_id: sprintList.id,
            user_id: signUpData.user.id,
            title: 'Review BLEN Consult MVP architecture',
            is_done: false,
          },
          {
            list_id: sprintList.id,
            user_id: signUpData.user.id,
            title: 'Book first ATF mentor call',
            is_done: false,
          },
          {
            list_id: personalList.id,
            user_id: signUpData.user.id,
            title: 'Organize weekly study notes',
            is_done: true,
          },
          {
            list_id: personalList.id,
            user_id: signUpData.user.id,
            title: 'Prepare weekend groceries list',
            is_done: false,
          },
        ]);
      }
    }
  }

  return null;
}
