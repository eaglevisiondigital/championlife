// PR 237 only. The database rechecks finance permissions on each read.
(() => {
  'use strict';
  const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
  const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
  window.readGivingReport = async () => {
    const cfg = window.CHAMPION_LIFE_SUPABASE;
    const auth = window.ChampionLifeAuth;
    if (location.origin !== origin || cfg?.url !== project ||
        !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(cfg.publishableKey) || !auth?.client ||
        !(await auth.getSession())?.user) throw Error('Sign in to the TEST staff workspace.');
    const {data, error} = await auth.client.rpc('gp_test_giving_report');
    if (error || data?.merchant !== '1376550' || data.sandbox !== true)
      throw Error('The TEST finance report is unavailable.');
    return data;
  };
})();
