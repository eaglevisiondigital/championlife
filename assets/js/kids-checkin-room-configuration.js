// This catalog supplies optional tenant room presets and approved label artwork.
// Eligibility presets stay disabled until the tenant's exact rules are confirmed.
window.KidsCheckinRoomConfiguration = {
  'champion-life': {
    labelLogos: {},
    rooms: [
      // The public program cards group Nursery and Toddlers without separate cutoffs.
      { name: 'Nursery', label_logo: 'lion', enabled: false },
      { name: 'Toddlers', label_logo: 'lion', enabled: false },
      // The public bands are age three through kindergarten and grades one through five.
      { name: 'Early Elementary', label_logo: 'lion', enabled: false },
      { name: 'Upper Elementary', label_logo: 'crown', enabled: false },
      { name: 'Level Up', label_logo: 'crown', enabled: true, assignment_only: true }
    ]
  }
};
