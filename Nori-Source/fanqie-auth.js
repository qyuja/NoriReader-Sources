// The public reader and the official login page share fanqienovel.com cookies.
// Keep cookies in the native session; source modules never read them.
export function readerSession(input) {
  return input.sessionStatus?.member?.authenticated === true ? 'member' : undefined;
}

export async function readerAccount(nori) {
  let response;
  try {
    // This is the account check used by the official reader's common user store.
    response = await nori.http.request({
      endpoint: 'web', method: 'GET', path: '/api/user/info/v2', session: 'member'
    });
  } catch (error) {
    if (error?.code === 'auth_required') return { authenticated: false, isVip: false };
    throw error;
  }
  if (!response.body.trim().startsWith('{'))
    nori.fail('verification_required', '番茄账号检查未返回有效数据，请先在官网完成验证', '/sessions/member');
  const result = response.json();
  // Anonymous and expired sessions return HTTP 200, code -1, not a user object.
  if (result.code === -1) return { authenticated: false, isVip: false };
  if (result.code !== 0)
    nori.fail('source_error', '番茄账号检查失败：' + String(result.code), '/sessions/member');
  const account = result.data;
  if (!account || typeof account.id !== 'string' || !account.id.trim())
    nori.fail('value_invalid', '番茄账号检查缺少用户身份', '/sessions/member');
  return {
    authenticated: true,
    ...(typeof account.name === 'string' && account.name.trim() ? { displayName: account.name.trim() } : {}),
    // The website uses isVip for web reading; hasSerialPermission is for authors.
    isVip: account.isVip === true
  };
}

export async function check(input, nori) {
  const { authenticated, displayName } = await readerAccount(nori);
  return { authenticated, ...(displayName ? { displayName } : {}) };
}
