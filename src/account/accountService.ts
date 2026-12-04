import { getSupabaseClient } from '../online/supabaseClient.ts';
import {
  DEFAULT_PROFILE,
  mergeGuestProfileIntoCloud,
  type PlayerProfile,
} from '../store/profileSchema.ts';
import {
  dbRowToLeaderboardEntry,
  dbRowToPlayerProfile,
  profileToDbRow,
  usernameToSyntheticEmail,
  validateDisplayName,
  validatePassword,
  validateUsername,
  type AccountUser,
  type LeaderboardCategory,
  type LeaderboardEntry,
  type UserProfileDbRow,
  type UserRankSummary,
} from './accountTypes.ts';

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function mapSupabaseAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Sai tên đăng nhập hoặc mật khẩu.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'Tên đăng nhập này đã được sử dụng. Hãy chọn tên khác!';
  }
  if (lower.includes('email not confirmed')) {
    return 'Supabase đang bật xác nhận Email. Vào Supabase Dashboard → Authentication → Providers → Email và tắt "Confirm email".';
  }
  if (lower.includes('password should be at least')) {
    return 'Mật khẩu cần ít nhất 6 ký tự.';
  }
  if (lower.includes('relation') && lower.includes('user_profiles')) {
    return 'Chưa chạy file SQL tạo bảng user_profiles trên Supabase (xem SUPABASE_SETUP.md).';
  }
  if (lower.includes('rate limit')) {
    return 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.';
  }
  return message || 'Không thể kết nối máy chủ Supabase.';
}

export async function fetchOwnCloudProfile(
  userId: string,
): Promise<ServiceResult<{ user: AccountUser; profile: PlayerProfile } | null>> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình Supabase (.env.local).' };
  }

  const { data, error } = await client
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    return { ok: false, error: mapSupabaseAuthError(error.message) };
  }
  if (!data) {
    return { ok: true, data: null };
  }

  const row = data as UserProfileDbRow;
  return {
    ok: true,
    data: {
      user: {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        createdAt: row.created_at,
      },
      profile: dbRowToPlayerProfile(row),
    },
  };
}

export async function upsertCloudProfile(
  userId: string,
  username: string,
  displayName: string,
  profile: PlayerProfile,
): Promise<ServiceResult<void>> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình Supabase.' };
  }

  const payload = profileToDbRow(userId, username, displayName, profile);
  const { error } = await client
    .from('user_profiles')
    .upsert(payload, { onConflict: 'id' });

  if (error) {
    return { ok: false, error: mapSupabaseAuthError(error.message) };
  }
  return { ok: true, data: undefined };
}

export async function signUpWithUsername(
  rawUsername: string,
  rawDisplayName: string,
  rawPassword: string,
  guestProfile: PlayerProfile,
): Promise<ServiceResult<{ user: AccountUser; profile: PlayerProfile }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình Supabase trong .env.local.' };
  }

  const uCheck = validateUsername(rawUsername);
  if (!uCheck.ok) return uCheck;
  const dCheck = validateDisplayName(rawDisplayName);
  if (!dCheck.ok) return dCheck;
  const pCheck = validatePassword(rawPassword);
  if (!pCheck.ok) return pCheck;

  // Pre-check username availability via RPC (gracefully ignored if RPC not yet installed)
  const availRes = await client.rpc('is_username_available', {
    p_username: uCheck.value,
  });
  if (!availRes.error && availRes.data === false) {
    return {
      ok: false,
      error: 'Tên đăng nhập này đã tồn tại. Vui lòng chọn tên khác!',
    };
  }

  const email = usernameToSyntheticEmail(uCheck.value);
  const { data: authData, error: authError } = await client.auth.signUp({
    email,
    password: pCheck.value,
    options: {
      data: {
        username: uCheck.value,
        display_name: dCheck.value,
      },
    },
  });

  if (authError) {
    return { ok: false, error: mapSupabaseAuthError(authError.message) };
  }
  if (!authData.user) {
    return { ok: false, error: 'Không thể khởi tạo tài khoản mới.' };
  }
  if (!authData.session) {
    return {
      ok: false,
      error:
        'Tài khoản đã tạo nhưng Supabase đang bật "Confirm email". Hãy tắt mục này tại Authentication → Providers → Email trong Supabase Dashboard rồi đăng nhập lại.',
    };
  }

  const mergedProfile = mergeGuestProfileIntoCloud(
    guestProfile,
    DEFAULT_PROFILE,
  );
  const saveRes = await upsertCloudProfile(
    authData.user.id,
    uCheck.value,
    dCheck.value,
    mergedProfile,
  );
  if (!saveRes.ok) {
    return { ok: false, error: saveRes.error };
  }

  return {
    ok: true,
    data: {
      user: {
        id: authData.user.id,
        username: uCheck.value,
        displayName: dCheck.value,
        createdAt: authData.user.created_at,
      },
      profile: mergedProfile,
    },
  };
}

export async function signInWithUsername(
  rawUsername: string,
  rawPassword: string,
): Promise<ServiceResult<{ user: AccountUser; profile: PlayerProfile }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình Supabase trong .env.local.' };
  }

  const uCheck = validateUsername(rawUsername);
  if (!uCheck.ok) return uCheck;
  const pCheck = validatePassword(rawPassword);
  if (!pCheck.ok) return pCheck;

  const email = usernameToSyntheticEmail(uCheck.value);
  const { data: authData, error: authError } =
    await client.auth.signInWithPassword({
      email,
      password: pCheck.value,
    });

  if (authError || !authData.user) {
    return {
      ok: false,
      error: mapSupabaseAuthError(authError?.message ?? 'Đăng nhập thất bại.'),
    };
  }

  const existing = await fetchOwnCloudProfile(authData.user.id);
  if (!existing.ok) {
    return existing;
  }

  if (existing.data) {
    return { ok: true, data: existing.data };
  }

  // Fallback: auth user exists but user_profiles row was not created yet
  const meta = (authData.user.user_metadata ?? {}) as Record<string, unknown>;
  const fallbackDisplay =
    typeof meta.display_name === 'string' && meta.display_name.trim().length >= 2
      ? meta.display_name.trim()
      : uCheck.value;
  const initSave = await upsertCloudProfile(
    authData.user.id,
    uCheck.value,
    fallbackDisplay,
    DEFAULT_PROFILE,
  );
  if (!initSave.ok) {
    return { ok: false, error: initSave.error };
  }

  return {
    ok: true,
    data: {
      user: {
        id: authData.user.id,
        username: uCheck.value,
        displayName: fallbackDisplay,
        createdAt: authData.user.created_at,
      },
      profile: DEFAULT_PROFILE,
    },
  };
}

export async function signOutAccount(): Promise<ServiceResult<void>> {
  const client = getSupabaseClient();
  if (!client) return { ok: true, data: undefined };
  const { error } = await client.auth.signOut();
  if (error) {
    return { ok: false, error: mapSupabaseAuthError(error.message) };
  }
  return { ok: true, data: undefined };
}

export async function updateAccountDisplayName(
  userId: string,
  rawDisplayName: string,
): Promise<ServiceResult<string>> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình Supabase.' };
  }

  const dCheck = validateDisplayName(rawDisplayName);
  if (!dCheck.ok) return dCheck;

  const { error } = await client
    .from('user_profiles')
    .update({ display_name: dCheck.value })
    .eq('id', userId);

  if (error) {
    return { ok: false, error: mapSupabaseAuthError(error.message) };
  }
  return { ok: true, data: dCheck.value };
}

export async function updateAccountPassword(
  rawPassword: string,
): Promise<ServiceResult<void>> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình Supabase.' };
  }

  const pCheck = validatePassword(rawPassword);
  if (!pCheck.ok) return pCheck;

  const { error } = await client.auth.updateUser({ password: pCheck.value });
  if (error) {
    return { ok: false, error: mapSupabaseAuthError(error.message) };
  }
  return { ok: true, data: undefined };
}

export async function fetchGlobalLeaderboard(
  category: LeaderboardCategory,
  limit = 50,
  offset = 0,
): Promise<ServiceResult<LeaderboardEntry[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình Supabase (.env.local).' };
  }

  const { data, error } = await client.rpc('get_global_leaderboard', {
    p_category: category,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    return { ok: false, error: mapSupabaseAuthError(error.message) };
  }

  const rows = Array.isArray(data) ? data : [];
  return {
    ok: true,
    data: rows.map((row) =>
      dbRowToLeaderboardEntry(row as Record<string, unknown>),
    ),
  };
}

export async function fetchUserLeaderboardRank(
  userId: string,
  category: LeaderboardCategory,
): Promise<ServiceResult<UserRankSummary | null>> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình Supabase.' };
  }

  const { data, error } = await client.rpc('get_user_leaderboard_rank', {
    p_user_id: userId,
    p_category: category,
  });

  if (error) {
    return { ok: false, error: mapSupabaseAuthError(error.message) };
  }

  const rows = Array.isArray(data) ? data : [];
  if (rows.length === 0) {
    return { ok: true, data: null };
  }

  const first = rows[0] as Record<string, unknown>;
  const entry = dbRowToLeaderboardEntry(first);
  const rawTotal =
    typeof first.total_users === 'string'
      ? Number(first.total_users)
      : first.total_users;
  const totalUsers =
    typeof rawTotal === 'number' && Number.isFinite(rawTotal)
      ? Math.max(entry.rank, Math.floor(rawTotal))
      : entry.rank;

  return {
    ok: true,
    data: {
      ...entry,
      totalUsers,
    },
  };
}
