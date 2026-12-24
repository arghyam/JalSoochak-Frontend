import phedRajasthanEmblem from '@/assets/media/phed-rajasthan-emblem.png'
import jjmLogo from '@/assets/media/jjm_new_logo.svg'
import { ARGHYAM_SOCIAL_LINKS } from './arghyam-social-links'
import type { BrandingProfile } from './branding-profile'

const PHED_RAJASTHAN_WEBSITE =
  'https://phedwater.rajasthan.gov.in/content/raj/water/public-health-engineering-department/en/home.html'

export const RAJASTHAN_BRANDING: BrandingProfile = {
  header: {
    emblem: {
      src: phedRajasthanEmblem,
      alt: 'Government of Rajasthan emblem',
      invertOnDark: true,
    },
    governmentLine: 'Government of Rajasthan',
    departmentLine: 'Public Health Engineering Department',
    missionLine: 'जल जीवन मिशन (Jal Jeevan Mission)',
    partnerLogo: { src: jjmLogo, alt: 'Jal Jeevan Mission logo' },
  },
  footer: {
    socialLinks: ARGHYAM_SOCIAL_LINKS,
    quickLinks: [
      {
        key: 'phed-rajasthan-website',
        labelKey: 'branding.rajasthan.departmentWebsite',
        href: PHED_RAJASTHAN_WEBSITE,
      },
    ],
    contact: null,
    copyrightOrg: {
      labelKey: 'branding.rajasthan.copyrightOrg',
      href: PHED_RAJASTHAN_WEBSITE,
    },
  },
}
