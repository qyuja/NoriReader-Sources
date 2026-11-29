// The official desktop login writes _account as a percent-encoded JSON cookie.
// Its token stays in the native cookie jar and is injected only for this API.
export function accountSession(input) {
  return input.sessionStatus?.member?.authenticated === true ? 'member' : undefined;
}

export async function checkSession(input, nori) {
  let response;
  try {
    response = await nori.http.request({
      endpoint: 'web', session: 'member', method: 'GET',
      url: 'https://api.zhuishushenqi.com/user/info',
      credentialBindings: [{
        session: 'member', target: 'query', key: 'token',
        cookie: { url: 'https://www.zhuishushenqi.com/', name: '_account', jsonField: 'token' }
      }]
    });
  } catch (error) {
    if (error?.code === 'auth_required') return { authenticated: false };
    throw error;
  }
  if (response.status === 401) return { authenticated: false };
  if (response.status === 429) nori.fail('rate_limited', '追书神器账号检查过于频繁，请稍后重试', '/sessions/member');
  if (response.status < 200 || response.status >= 300)
    nori.fail('network', '追书神器账号检查返回 HTTP ' + response.status, '/sessions/member');
  if (!response.body.trim().startsWith('{'))
    nori.fail('verification_required', '追书神器账号检查未返回数据，请先在官网完成验证', '/sessions/member');
  const result = response.json();
  if (result.ok === false) return { authenticated: false };
  const user = result.user;
  if (result.ok !== true || typeof user?._id !== 'string' || !user._id.trim())
    nori.fail('value_invalid', '追书神器未返回有效账号身份', '/sessions/member');
  return { authenticated: true,
    ...(typeof user.nickname === 'string' && user.nickname.trim() ? { displayName: user.nickname.trim() } : {}) };
}
