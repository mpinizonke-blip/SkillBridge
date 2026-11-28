import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import CandidateProfileView, { type CandidateProfile } from '../components/CandidateProfileView';
import SkillPicker from '../components/SkillPicker';
import WorkExperienceEditor, { type WorkExperienceEntry, type ExperienceInput } from '../components/WorkExperienceEditor';
import ContactPreferences from '../components/ContactPreferences';
import GoogleAuthPanel, { type GoogleAuthResult } from '../components/GoogleAuthPanel';
import AccountContactSummary from '../components/AccountContactSummary';
import { sortedSkills, publicProfileLocation, institutionMatches } from '../lib/profileFormatting';

const API =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4001';

type User = {
  email?: string;
  name: string;
  role: string;
  skills: string;
};

type Job = {
  id: number;
  title: string;
  company: string;
  location: string;
  type: string;
  description: string;
  skills: string;
  status: string;
  experienceLevel: string;
  minimumExperienceYears: number;
  educationRequirement: string;
};

type Application = {
  id: number;
  jobId: number;
  status: string;
  Job?: {
    title: string;
    company?: string;
  };
  seeker?: {
    id: number;
    name: string;
    skills: string;
    educationLevel?: string | null;
    academicAverage?: number | null;
    experienceYears?: number | null;
    availability?: string | null;
    location?: string | null;
    suburb?: string | null;
    city?: string | null;
    province?: string | null;
    university?: string | null;
    studyStatus?: string | null;
    graduationYear?: number | null;
  };
};

type SeekerProfile = {
  profilePictureUrl: string;
  name: string;
  skills: string;
  location: string;
  streetAddress: string;
  suburb: string;
  city: string;
  province: string;
  postalCode: string;
  university: string;
  linkedInUrl: string;
  educationLevel: string;
  studyStatus: string;
  graduationYear: number | null;
  academicAverage: number | null;
  experienceYears: number;
  availability: string;
  bio: string;
  nationality: string;
  hasNationalityProof: boolean;
  missingApplicationFields: string[];
};

const emptyProfile: SeekerProfile = {
  profilePictureUrl: '',
  name: '',
  skills: '',
  location: '',
  streetAddress: '',
  suburb: '',
  city: '',
  province: '',
  postalCode: '',
  university: '',
  linkedInUrl: '',
  educationLevel: '',
  studyStatus: '',
  graduationYear: null,
  academicAverage: null,
  experienceYears: 0,
  availability: '',
  bio: '',
  nationality: '',
  hasNationalityProof: false,
  missingApplicationFields: ['Full name', 'Location', 'Highest qualification', 'At least one skill', 'About me', 'Availability']
};
type Certificate = {
  id: number;
  title: string;
  issuer: string;
  originalFilename: string;
  mimeType: string;
  createdAt: string;
};

type ApplicantProfile = {
  profile: CandidateProfile;
  certificates: Certificate[];
  experience: WorkExperienceEntry[];
};
type Match = {
  job: Job;
  score: number;
  matchedSkills: string[];
};

function calculateApplicantMatch(application: Application, job: Job) {
  const requiredSkills = (job.skills || '')
    .split(',')
    .map(skill => skill.trim().toLowerCase())
    .filter(Boolean);

  const applicantSkills = (application.seeker?.skills || '')
    .split(',')
    .map(skill => skill.trim().toLowerCase())
    .filter(Boolean);

  const matchedSkills = requiredSkills.filter(skill =>
    applicantSkills.includes(skill)
  );

  const education = (application.seeker?.educationLevel || '')
    .toLowerCase();

  const educationRequirement = (job.educationRequirement || 'ANY')
    .toUpperCase();

  const educationRanks: Record<string, number> = {
    MATRIC: 1,
    CERTIFICATE: 2,
    DIPLOMA: 3,
    DEGREE: 4
  };

  function applicantEducationRank(value: string): number | null {
    if (!value.trim()) return null;
    if (/degree|bachelor|honours|master|phd|doctorate/.test(value)) return 4;
    if (/diploma/.test(value)) return 3;
    if (/certificate/.test(value)) return 2;
    if (/matric|grade 12|national senior certificate/.test(value)) return 1;
    return null;
  }

  const minimumExperience = Number(job.minimumExperienceYears || 0);
  const experience = application.seeker?.experienceYears;

  let weightedScore = 0;
  let availableWeight = 0;

  if (requiredSkills.length > 0) {
    weightedScore +=
      (matchedSkills.length / requiredSkills.length) * 60;
    availableWeight += 60;
  }

  if (minimumExperience > 0 && experience != null) {
    weightedScore +=
      (experience >= minimumExperience ? 1 : 0) * 20;
    availableWeight += 20;
  }

  if (educationRequirement !== 'ANY') {
    const requiredRank = educationRanks[educationRequirement];
    const candidateRank = applicantEducationRank(education);

    if (requiredRank != null && candidateRank != null) {
      weightedScore +=
        (candidateRank >= requiredRank ? 1 : 0) * 20;
      availableWeight += 20;
    }
  }

  return {
    score: availableWeight > 0
      ? Math.round((weightedScore / availableWeight) * 100)
      : null,
    matchedSkills,
    requiredSkillsCount: requiredSkills.length,
    educationKnown: educationRequirement === 'ANY' ||
      applicantEducationRank(education) !== null,
    experienceKnown: minimumExperience === 0 ||
      experience != null
  };
}
// Admin moderation cards: actions continue to use the existing verify endpoint.
function AdminOpportunityCard({
  job,
  onDecision
}: {
  job: Job;
  onDecision: (id: number, status: 'APPROVED' | 'REJECTED') => void;
}) {
  const isPending = job.status === 'PENDING';
  return (
    <article className="sb-admin-job-card">
      <div className="sb-admin-job-header">
        <div>
          <span className={`sb-admin-status sb-admin-${job.status.toLowerCase()}`}>
            {job.status === 'PENDING' ? 'Awaiting approval' : job.status.toLowerCase()}
          </span>
          <h3>{job.title}</h3>
        </div>
        <span className="sb-admin-job-type">{job.type}</span>
      </div>
      <p className="sb-admin-job-meta"><strong>{job.company}</strong> · {job.location}</p>
      <p className="sb-admin-job-description">{job.description}</p>
      <div className="sb-admin-job-details">
        <span><strong>Skills:</strong> {job.skills || 'Not specified'}</span>
        <span><strong>Experience:</strong> {job.experienceLevel === 'NONE' ? 'Not required' : job.experienceLevel?.toLowerCase() || 'Entry level'}</span>
        <span><strong>Min. years:</strong> {job.minimumExperienceYears ?? 0}</span>
      </div>
      {isPending && (
        <div className="sb-admin-job-actions">
          <button type="button" className="sb-admin-decision sb-admin-approve"
            onClick={() => onDecision(job.id, 'APPROVED')}>
            Approve opportunity
          </button>
          <button type="button" className="sb-admin-decision sb-admin-reject"
            onClick={() => {
              if (window.confirm(`Reject “${job.title}”? This will prevent it from appearing to job seekers.`)) {
                onDecision(job.id, 'REJECTED');
              }
            }}>
            Reject
          </button>
        </div>
      )}
    </article>
  );
}

type DashboardItem = { slug: string; label: string; description: string };

const DASHBOARD_ITEMS: Record<string, DashboardItem[]> = {
  SEEKER: [
    { slug: 'overview', label: 'Overview', description: 'Your job search at a glance' },
    { slug: 'opportunities', label: 'Find opportunities', description: 'Search jobs and apply' },
    { slug: 'applications', label: 'My applications', description: 'Track your progress' },
    { slug: 'profile', label: 'My profile', description: 'Edit your professional profile' },
    { slug: 'profile-preview', label: 'Employer preview', description: 'See the profile employers can review' },
    { slug: 'certificates', label: 'Certificates', description: 'Manage supporting documents' },
    { slug: 'contact', label: 'Contact & alerts', description: 'Private contact details and job email preferences' }
  ],
  EMPLOYER: [
    { slug: 'overview', label: 'Overview', description: 'Your hiring activity at a glance' },
    { slug: 'opportunities', label: 'My opportunities', description: 'View and close your posts' },
    { slug: 'post-job', label: 'Post an opportunity', description: 'Create a new job listing' },
    { slug: 'contact', label: 'Contact details', description: 'Keep your account telephone number updated' },
    { slug: 'applicants', label: 'Applicants', description: 'Review and shortlist candidates' }
  ],
  ADMIN: [
    { slug: 'overview', label: 'Overview', description: 'Moderation at a glance' },
    { slug: 'opportunities', label: 'Review opportunities', description: 'Approve or reject listings' },
    { slug: 'applications', label: 'Applications', description: 'View application activity' }
  ]
};

export default function Home() {
  const router = useRouter();
  // The dedicated preview route always renders the read-only employer view.
  // Other dashboard sections continue to use the existing dynamic route.
  const isDedicatedPreview = router.pathname === '/dashboard/profile-preview';
  const isDashboardRoute = router.pathname === '/dashboard/[section]' || isDedicatedPreview;
  const section = isDedicatedPreview
    ? 'profile-preview'
    : isDashboardRoute && typeof router.query.section === 'string'
    ? router.query.section
    : 'overview';
  const [restoringSession, setRestoringSession] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuToggleRef = useRef<HTMLButtonElement>(null);
  const [skillbridgeInfoPage, setSkillbridgeInfoPage] =
    useState<'home' | 'about' | 'help'>('home');
  const [profile, setProfile] = useState<SeekerProfile>(emptyProfile);
  const [savedProfile, setSavedProfile] = useState<SeekerProfile>(emptyProfile);
  const [pictureError, setPictureError] = useState('');
  const [experiences, setExperiences] = useState<WorkExperienceEntry[]>([]);
  const [nationalityProofFile, setNationalityProofFile] = useState<File | null>(null);
  const [uploadingNationalityProof, setUploadingNationalityProof] = useState(false);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [certificateTitle, setCertificateTitle] = useState('');
  const [certificateIssuer, setCertificateIssuer] = useState('');
  const [certificateFile, setCertificateFile] = useState<File | null>(null);
  const [uploadingCertificate, setUploadingCertificate] = useState(false);
  const [selectedApplicant, setSelectedApplicant] = useState<ApplicantProfile | null>(null);
  const [selectedApplicantId, setSelectedApplicantId] = useState<number | null>(null);
  const [loadingApplicant, setLoadingApplicant] = useState(false);
  useEffect(() => {
    if (!selectedApplicant) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedApplicant(null);
        setSelectedApplicantId(null);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedApplicant]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [pictureFile, setPictureFile] = useState<File | null>(null);
  const [uploadingPicture, setUploadingPicture] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const navigation = user ? (DASHBOARD_ITEMS[user.role] || []) : [];
  const isProfilePreview = section === 'profile-preview' && user?.role === 'SEEKER';
  const profileCompletionValues = [profile.name, profile.city || profile.location, profile.educationLevel,
    profile.availability, profile.skills, profile.bio];
  const profileCompleted = profileCompletionValues.filter(value => value.trim().length > 0).length;
  const profileCompletion = Math.round(profileCompleted / profileCompletionValues.length * 100);
  const profileHasUnsavedChanges = JSON.stringify(profile) !== JSON.stringify(savedProfile);
  const missingProfileFields = savedProfile.missingApplicationFields || [];
  const canApply = user?.role === 'SEEKER' && missingProfileFields.length === 0;
  const recommendedTab = router.query.tab === 'recommended';
  const isJobsSection = isDashboardRoute && section === 'opportunities';
  const isApplicationsSection = isDashboardRoute && (section === 'applications' || (section === 'applicants' && user?.role === 'EMPLOYER'));

  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobSearch, setJobSearch] = useState('');
  const [jobField, setJobField] = useState('ALL');

  const filteredJobs = jobs.filter(job => {
    if (user?.role !== 'SEEKER') return true;

    const search = jobSearch.trim().toLowerCase();

    const searchableText = [
      job.title,
      job.company,
      job.description,
      job.skills,
      job.type
    ].join(' ').toLowerCase();

    const matchesSearch =
      !search || searchableText.includes(search);

    const fieldKeywords: Record<string, string[]> = {
      DATA: ['data', 'analytics', 'analyst', 'statistics', 'excel', 'sql'],
      IT: ['software', 'developer', 'programming', 'python', 'web', 'it support'],
      FINANCE: ['finance', 'accounting', 'banking', 'financial', 'bookkeeping'],
      ADMIN: ['administration', 'admin', 'reception', 'customer service', 'office', 'assistant'],
      DESIGN: ['design', 'creative', 'graphics', 'content', 'media'],
      EDUCATION: ['education', 'teaching', 'tutor', 'training', 'school']
    };

    const keywords = fieldKeywords[jobField] || [];

    const matchesField =
      jobField === 'ALL' ||
      keywords.some(keyword => searchableText.includes(keyword));

    return matchesSearch && matchesField;
  });
  const [applications, setApplications] = useState<Application[]>([]);
  const [applicantFilters, setApplicantFilters] = useState({
    skills: '0',
    education: 'ANY',
    experience: '0',
    academicAverage: '0',
    status: 'ALL',
    skillQuery: '',
    universityQuery: '',
    locationQuery: ''
  });
  const [matches, setMatches] = useState<Match[]>([]);
  const recommendedMatches = matches.filter(match => match.score > 0 && match.job.status === 'APPROVED');
  const displayedJobs = (user?.role === 'SEEKER' && recommendedTab)
    ? recommendedMatches.map(match => match.job).filter(job => filteredJobs.some(result => result.id === job.id))
    : filteredJobs;

  const employerJobGroups = jobs
    .map(job => {
      const rankedApplicants = applications
        .filter(application => application.jobId === job.id)
        .map(application => ({
          application,
          match: calculateApplicantMatch(application, job)
        }))
        .sort((a, b) => {
          if (a.match.score === null && b.match.score === null) {
            return a.application.id - b.application.id;
          }
          if (a.match.score === null) return 1;
          if (b.match.score === null) return -1;
          return b.match.score - a.match.score ||
            a.application.id - b.application.id;
        });

      const filteredApplicants = rankedApplicants.filter(({ application, match }) => {
        const seeker = application.seeker;

        if (
          applicantFilters.status !== 'ALL' &&
          application.status !== applicantFilters.status
        ) return false;

        // Search only candidates who applied to this employer's jobs.
        // Exact street address is never sent to this view.
        const searchSkills = applicantFilters.skillQuery
          .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
        const candidateSkills = sortedSkills(seeker?.skills || '').map(s => s.toLowerCase());
        if (!searchSkills.every(term => candidateSkills.some(skill => skill.includes(term)))) return false;
        if (!institutionMatches(seeker?.university || '', applicantFilters.universityQuery)) return false;
        const publicAddress = [seeker?.location, seeker?.suburb, seeker?.city, seeker?.province]
          .filter(Boolean).join(' ').toLowerCase();
        if (!publicAddress.includes(applicantFilters.locationQuery.trim().toLowerCase())) return false;

        if (
          match.requiredSkillsCount > 0 &&
          match.matchedSkills.length < Number(applicantFilters.skills)
        ) return false;

        if (
          applicantFilters.education !== 'ANY' &&
          !(seeker?.educationLevel || '').toLowerCase()
            .includes(applicantFilters.education.toLowerCase())
        ) return false;

        if (
          Number(applicantFilters.experience) > 0 &&
          (seeker?.experienceYears == null ||
            seeker.experienceYears < Number(applicantFilters.experience))
        ) return false;

        if (
          Number(applicantFilters.academicAverage) > 0 &&
          (seeker?.academicAverage == null ||
            seeker.academicAverage < Number(applicantFilters.academicAverage))
        ) return false;

        return true;
      });

      return {
        job,
        applicants: filteredApplicants,
        totalApplicants: rankedApplicants.length
      };
    })
    .filter(group => group.totalApplicants > 0);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message.startsWith('Welcome, ')) return;
    const timer = window.setTimeout(() => {
      setMessage(current => current === message ? '' : current);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [message]);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    company: '',
    location: '',
    type: 'Micro-internship',
    description: '',
    skills: '',
    experienceLevel: 'ENTRY',
    minimumExperienceYears: 0,
    educationRequirement: 'ANY'
  });

  async function request(
    path: string,
    method = 'GET',
    body?: unknown,
    authToken = token
  ) {
    const response = await fetch(API + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + authToken
      },
      body:
        body !== undefined
          ? JSON.stringify(body)
          : undefined
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Request failed.');
    }

    return data;
  }

  async function load(authToken = token, role = user?.role) {
    if (!authToken) return;

    try {
      const [jobData, applicationData] = await Promise.all([
        request('/api/jobs', 'GET', undefined, authToken),
        request('/api/applications', 'GET', undefined, authToken)
      ]);

      setJobs(jobData);
      setApplications(applicationData);

      if (role === 'SEEKER') {
        await loadProfile(authToken);
        await loadCertificates(authToken);
        await loadExperiences(authToken);
        const matchData = await request(
          '/api/matches',
          'GET',
          undefined,
          authToken
        );
        setMatches(matchData);
      } else {
        setMatches([]);
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to load dashboard.'
      );
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      const savedToken = sessionStorage.getItem('skillbridge_token');
      const savedUser = sessionStorage.getItem('skillbridge_user');

      if (!savedToken || !savedUser) {
        if (!cancelled) setRestoringSession(false);
        return;
      }

      try {
        const parsedUser = JSON.parse(savedUser);

        if (
          !parsedUser ||
          typeof parsedUser.name !== 'string' ||
          typeof parsedUser.role !== 'string'
        ) {
          sessionStorage.removeItem('skillbridge_token');
          sessionStorage.removeItem('skillbridge_user');
          return;
        }

        const response = await fetch(API + '/api/jobs', {
          headers: {
            Authorization: 'Bearer ' + savedToken
          }
        });

        if (response.status === 401 || response.status === 403) {
          sessionStorage.removeItem('skillbridge_token');
          sessionStorage.removeItem('skillbridge_user');
          return;
        }

        if (!response.ok) return;

        if (!cancelled) {
          setToken(savedToken);
          setUser(parsedUser);
        }
      } catch {
        // Don't erase a saved session on a temporary network failure.
      } finally {
        if (!cancelled) setRestoringSession(false);
      }
    }

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (token && user) {
      void load(token, user.role);
    }
  }, [token, user?.role]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileMenuToggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const mobileMedia = window.matchMedia('(max-width: 640px)');
    const closeOnResize = () => setMobileMenuOpen(false);
    mobileMedia.addEventListener('change', closeOnResize);
    return () => mobileMedia.removeEventListener('change', closeOnResize);
  }, []);

  // Keep each role inside its allowed pages and send unauthenticated users
  // back to the sign-in page. Backend JWT and role checks remain authoritative.
  useEffect(() => {
    if (!router.isReady || restoringSession) return;

    if (isDashboardRoute) {
      if (!user) {
        void router.replace('/');
      } else if (section === 'matches' && user.role === 'SEEKER') {
        void router.replace('/dashboard/opportunities?tab=recommended');
      } else if (!navigation.some(item => item.slug === section) && !isProfilePreview) {
        void router.replace('/dashboard/overview');
      }
    } else if (user && skillbridgeInfoPage === 'home') {
      void router.replace('/dashboard/overview');
    }
  }, [router.isReady, router.pathname, router.query.section,
    restoringSession, user?.role, skillbridgeInfoPage]);

  async function loadProfile(authToken = token) {
    try {
      const data = await request(
        '/api/profile',
        'GET',
        undefined,
        authToken
      );
      const currentProfile: SeekerProfile = {
        name: data.name || '',
        skills: data.skills || '',
        location: data.location || '',
        streetAddress: data.streetAddress || '',
        suburb: data.suburb || '',
        city: data.city || '',
        province: data.province || '',
        postalCode: data.postalCode || '',
        university: data.university || '',
        linkedInUrl: data.linkedInUrl || '',
        educationLevel: data.educationLevel || '',
        studyStatus: data.studyStatus || '',
        graduationYear: data.graduationYear ?? null,
        academicAverage: data.academicAverage ?? null,
        experienceYears: data.experienceYears ?? 0,
        availability: data.availability || '',
        bio: data.bio || '',
        nationality: data.nationality || '',
        hasNationalityProof: Boolean(data.hasNationalityProof),
        missingApplicationFields: Array.isArray(data.missingApplicationFields) ? data.missingApplicationFields : emptyProfile.missingApplicationFields,
        profilePictureUrl: data.profilePictureUrl || ''
      };
      setProfile(currentProfile);
      setSavedProfile(currentProfile);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Unable to load profile.'
      );
    }
  }

  async function loadExperiences(authToken = token) {
    try {
      const rows = await request('/api/profile/experiences', 'GET', undefined, authToken);
      setExperiences(rows);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to load work experience.');
    }
  }

  async function saveExperience(entry: ExperienceInput, editId?: number): Promise<boolean> {
    try {
      await request(editId == null ? '/api/profile/experiences' : '/api/profile/experiences/' + editId,
        editId == null ? 'POST' : 'PATCH', entry);
      await Promise.all([loadExperiences(), loadProfile()]);
      setMessage('Work experience saved.');
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save work experience.');
      return false;
    }
  }

  async function removeExperience(id: number) {
    try {
      await request('/api/profile/experiences/' + id, 'DELETE');
      await Promise.all([loadExperiences(), loadProfile()]);
      setMessage('Experience removed.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to remove experience.');
    }
  }

  async function uploadNationalityProof() {
    if (!nationalityProofFile) return setMessage('Choose a proof document first.');
    if (!savedProfile.nationality) return setMessage('Save your nationality before uploading proof.');
    if (nationalityProofFile.size > 5 * 1024 * 1024) return setMessage('Document must be 5 MB or smaller.');
    setUploadingNationalityProof(true);
    try {
      const body = new FormData();
      body.append('document', nationalityProofFile);
      const response = await fetch(API + '/api/profile/nationality-proof', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token }, body
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Document upload failed.');
      setNationalityProofFile(null);
      await loadProfile();
      setMessage('Private document uploaded. Only your account can retrieve it.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Document upload failed.');
    } finally {
      setUploadingNationalityProof(false);
    }
  }

  async function downloadNationalityProof() {
    try {
      const response = await fetch(API + '/api/profile/nationality-proof', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'Could not download your document.');
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'nationality-proof';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Document could not be downloaded.');
    }
  }

  async function removeNationalityProof() {
    if (!window.confirm('Delete your uploaded proof document?')) return;
    try {
      await request('/api/profile/nationality-proof', 'DELETE');
      await loadProfile();
      setMessage('Private document deleted.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not delete proof document.');
    }
  }

  function chooseProfilePicture(file: File | null) {
    setPictureError('');
    if (!file) {
      setPictureFile(null);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPictureFile(null);
      setPictureError('Choose a JPG, PNG or WebP image.');
    } else if (file.size > 3 * 1024 * 1024) {
      setPictureFile(null);
      setPictureError('Picture must be 3 MB or smaller.');
    } else {
      setPictureFile(file);
    }
  }

  async function uploadProfilePicture() {
    if (!pictureFile) {
      setPictureError('Please choose a picture first.');
      return;
    }
    setPictureError('');
    setUploadingPicture(true);

    try {
      const formData = new FormData();
      formData.append('picture', pictureFile);

      const response = await fetch(API + '/api/profile/picture', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
        body: formData
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Picture upload failed.');
      }
      setProfile(previous => ({ ...previous, profilePictureUrl: data.profilePictureUrl }));
      setSavedProfile(previous => ({ ...previous, profilePictureUrl: data.profilePictureUrl }));
      setPictureFile(null);
      setMessage('Profile picture uploaded successfully!');
    } catch (error) {
      const explanation = error instanceof Error ? error.message : 'Picture upload failed.';
      setPictureError(explanation);
      setMessage(explanation);
    } finally {
      setUploadingPicture(false);
    }
  }
  async function loadCertificates(authToken = token) {
    try {
      const data = await request(
        '/api/certificates',
        'GET',
        undefined,
        authToken
      );
      setCertificates(data);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to load certificates.'
      );
    }
  }

  async function uploadCertificate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!certificateFile) {
      setMessage('Please select a certificate.');
      return;
    }

    if (certificateFile.size > 5 * 1024 * 1024) {
      setMessage('The document must be 5 MB or smaller.');
      return;
    }

    setUploadingCertificate(true);

    try {
      const formData = new FormData();
      formData.append('title', certificateTitle);
      formData.append('issuer', certificateIssuer);
      formData.append('document', certificateFile);

      const response = await fetch(API + '/api/certificates', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token
        },
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Certificate upload failed.');
      }

      setCertificateTitle('');
      setCertificateIssuer('');
      setCertificateFile(null);
      await loadCertificates();
      setMessage('Certificate uploaded successfully!');
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Certificate upload failed.'
      );
    } finally {
      setUploadingCertificate(false);
    }
  }

  async function viewCertificate(id: number) {
    try {
      const data = await request('/api/certificates/' + id + '/file');

      if (!data.url) {
        throw new Error('Document URL unavailable.');
      }

      const link = document.createElement('a');
      link.href = data.url;
      link.rel = 'noopener noreferrer';
      link.download = '';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to open certificate.'
      );
    }
  }

  async function viewApplicantProfile(seekerId: number) {
    setLoadingApplicant(true);
    setSelectedApplicant(null);
    setSelectedApplicantId(seekerId);

    try {
      const data = await request(
        '/api/applicants/' + seekerId + '/profile'
      );
      setSelectedApplicant(data);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to load applicant profile.'
      );
    } finally {
      setLoadingApplicant(false);
    }
  }
  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const saved = await request('/api/profile', 'PATCH', profile);
      setProfile(saved);
      setSavedProfile(saved);
      setUser(previous => previous ? {
        ...previous,
        name: saved.name,
        skills: saved.skills
      } : previous);
      setMessage('Your profile has been saved successfully.');
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Unable to save profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  }
  function acceptGoogleSession(data: GoogleAuthResult) {
    sessionStorage.setItem('skillbridge_token', data.token);
    sessionStorage.setItem('skillbridge_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    setPassword('');
    setMessage('Welcome, ' + data.user.name + '!');
    void router.push('/dashboard/overview');
  }

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage('');
    setLoading(true);

    try {
      const response = await fetch(API + '/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email.trim(),
          password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Invalid credentials.');
      }

      if (!data.token || !data.user) {
        throw new Error('Invalid response from the server.');
      }

      sessionStorage.setItem('skillbridge_token', data.token);
      sessionStorage.setItem(
        'skillbridge_user',
        JSON.stringify(data.user)
      );
      setToken(data.token);
      setUser(data.user);
      setPassword('');
      setMessage('Welcome, ' + data.user.name + '!');
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to sign in.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function action(
    path: string,
    method = 'POST',
    body?: unknown
  ) {
    try {
      await request(path, method, body);
      setMessage('Saved successfully.');
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Action failed.'
      );
    }
  }

  function logout() {
    sessionStorage.removeItem('skillbridge_token');
    sessionStorage.removeItem('skillbridge_user');
    setToken('');
    setUser(null);
    setPassword('');
    setJobs([]);
    setApplications([]);
    setMatches([]);
    setCertificates([]);
    setExperiences([]);
    setNationalityProofFile(null);
    setProfile(emptyProfile);
    setSavedProfile(emptyProfile);
    setPictureFile(null);
    setPictureError('');
    setSelectedApplicant(null);
    setSelectedApplicantId(null);
    setMessage('You have signed out.');
  }

  const css: Record<string, CSSProperties> = {
    page: {
      fontFamily: 'Inter, Arial, system-ui, sans-serif',
      background: '#f5f7fb',
      minHeight: '100vh',
      color: '#142338'
    },
    nav: {
      background: '#122c45',
      color: 'white',
      padding: '22px 6%',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 12
    },
    main: {
      maxWidth: 1120,
      margin: 'auto',
      padding: '36px 20px'
    },
    card: {
      background: 'white',
      border: '1px solid #e3e8ef',
      borderRadius: 16,
      padding: 24,
      marginBottom: 18,
      boxShadow: '0 6px 20px #14233808'
    },
    input: {
      padding: 12,
      borderRadius: 9,
      border: '1px solid #cbd5e1',
      width: '100%',
      margin: '6px 0 12px',
      boxSizing: 'border-box'
    },
    button: {
      background: '#0c806c',
      color: 'white',
      border: 0,
      borderRadius: 9,
      padding: '11px 18px',
      cursor: 'pointer',
      fontWeight: 700,
      marginRight: 8
    },
    tag: {
      background: '#e8f7f1',
      color: '#07664e',
      borderRadius: 20,
      padding: '5px 10px',
      fontSize: 12
    }
  };

  return (
    <div style={css.page}>
      <style jsx global>{`
        .sb-dashboard-shell { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 24px; align-items: start; }
        .sb-dashboard-sidebar { position: sticky; top: 18px; background: #ffffff; border: 1px solid #e3e8ef; border-radius: 16px; padding: 18px; }
        .sb-dashboard-nav { display: flex; flex-direction: column; gap: 7px; }
        .sb-dashboard-link { text-decoration: none; display: block; padding: 12px 13px; border-radius: 10px; color: #34465a; font-weight: 600; font-size: 14px; }
        .sb-dashboard-link:hover { background: #edf6f3; }
        .sb-dashboard-link[aria-current="page"] { background: #e5f5f0; color: #08735b; }
        .sb-dashboard-content { min-width: 0; }
        /* Employer job posting: concise labels and legible fields. */
        .sb-job-form-intro { margin: 0 0 22px; color: #52647a; font-size: 14px; line-height: 1.6; }
        .sb-job-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; }
        .sb-job-form-grid-secondary { margin-top: 6px; }
        .sb-job-form label { display: block; min-width: 0; color: #2b435a; font-size: 14px; font-weight: 700; }
        .sb-job-form input, .sb-job-form select, .sb-job-form textarea { display: block; font-family: inherit; font-size: 14px; font-weight: 400; color: #142338; }
        .sb-job-form input:focus-visible, .sb-job-form select:focus-visible, .sb-job-form textarea:focus-visible { outline: 2px solid #0c806c; outline-offset: 2px; }
        .sb-job-description { margin-top: 6px; }
        .sb-job-form textarea { min-height: 146px; resize: vertical; line-height: 1.6; }
        .sb-job-form-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 5px; }
        .sb-job-form-footer span { font-size: 12px; color: #52647a; }
        @media (max-width: 640px) { .sb-job-form-grid { grid-template-columns: minmax(0, 1fr); } .sb-job-form-card { padding: 18px !important; } }
        .sb-admin-workspace { display: grid; gap: 17px; }
        .sb-admin-queue-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
        .sb-admin-queue-heading h2 { margin: 0; font-size: 21px; }
        .sb-admin-queue-heading p { margin: 7px 0 0; color: #52647a; font-size: 14px; }
        .sb-admin-count { border-radius: 30px; padding: 7px 12px; background: #e7f0f6; color: #29465f; font-size: 13px; font-weight: 750; }
        .sb-admin-empty { background: #fff; border: 1px solid #dfe8ed; border-radius: 16px; padding: 24px; }
        .sb-admin-empty strong { display: block; font-size: 16px; }
        .sb-admin-empty p { color: #52647a; margin-bottom: 0; }
        .sb-admin-job-card { background: #fff; border: 1px solid #e2e9ef; border-radius: 16px; padding: 20px 22px; box-shadow: 0 4px 18px #112b4310; min-width: 0; }
        .sb-admin-job-header { display: flex; flex-wrap: wrap; align-items: start; justify-content: space-between; gap: 12px; }
        .sb-admin-job-header h3 { margin: 9px 0 0; font-size: 19px; color: #112b43; }
        .sb-admin-job-type { font-size: 12px; color: #466075; padding: 7px 9px; background: #edf3f7; border-radius: 15px; }
        .sb-admin-status { font-size: 11px; font-weight: 800; text-transform: uppercase; padding: 5px 9px; border-radius: 20px; color: #24546f; background: #e8f0f6; }
        .sb-admin-pending { color: #925415; background: #fff1d9; }
        .sb-admin-approved { color: #07664e; background: #dcf5e9; }
        .sb-admin-rejected, .sb-admin-closed { color: #9f3345; background: #fde8ed; }
        .sb-admin-job-meta { color: #29465f; margin: 12px 0; font-size: 14px; }
        .sb-admin-job-description { white-space: pre-wrap; color: #263b50; line-height: 1.55; margin: 12px 0; }
        .sb-admin-job-details { color: #54697a; font-size: 12px; display: flex; flex-wrap: wrap; gap: 8px 18px; }
        .sb-admin-job-actions { display: flex; flex-wrap: wrap; gap: 10px; padding-top: 15px; border-top: 1px solid #e4ebf1; margin-top: 17px; }
        .sb-admin-decision { padding: 11px 16px; border-radius: 9px; font-weight: 750; font-size: 14px; cursor: pointer; }
        .sb-admin-approve { background: #0c806c; border: 1px solid #0c806c; color: #fff; }
        .sb-admin-reject { background: #fff; border: 1px solid #c6d3df; color: #a12b3c; }
        .sb-admin-reviewed { border-radius: 16px; border: 1px solid #dfe7ee; background: #fff; padding: 0; }
        .sb-admin-reviewed > summary { cursor: pointer; padding: 17px 20px; font-weight: 800; color: #1c3a51; }
        .sb-admin-reviewed-body { padding: 0 15px 15px; display: grid; gap: 12px; }
        .sb-admin-reviewed .sb-admin-job-card { box-shadow: none; }
        .sb-admin-activity-list { display: grid; gap: 12px; }
        .sb-admin-activity-card { border-radius: 14px; border: 1px solid #e2e9ef; background: #fff; padding: 17px 20px; }
        .sb-admin-activity-card h3 { color: #112b43; margin: 7px 0; font-size: 16px; }
        .sb-admin-activity-card p { margin: 5px 0; font-size: 14px; color: #53677c; }
        .sb-admin-activity-header { display: flex; flex-wrap: wrap; gap: 8px; justify-content: space-between; align-items: center; }
        @media (max-width: 640px) { .sb-admin-job-card, .sb-admin-activity-card { padding: 15px; } .sb-admin-job-actions button { width: 100%; } }
        /* Compact, responsive employer applicant workspace. */
        .sb-applicant-filters { padding: 0; overflow: hidden; }
        .sb-applicant-filters > summary { list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px 20px; cursor: pointer; font-weight: 800; color: #122c45; }
        .sb-applicant-filters > summary::-webkit-details-marker { display: none; }
        .sb-applicant-filters > summary::after { content: 'Show filters +'; color: #08735b; font-size: 13px; white-space: nowrap; }
        .sb-applicant-filters[open] > summary::after { content: 'Hide filters −'; }
        .sb-applicant-filter-body { border-top: 1px solid #e3e8ef; padding: 18px 20px 20px; }
        .sb-applicant-filter-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; }
        .sb-applicant-filter-grid label { display: block; min-width: 0; font-size: 13px; font-weight: 700; color: #34516b; }
        .sb-applicant-filter-grid input, .sb-applicant-filter-grid select { display: block; width: 100%; max-width: 100%; min-width: 0; margin: 7px 0 0; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 9px; padding: 11px; background: #fff; font-size: 14px; color: #122c45; }
        .sb-applicant-group { margin-top: 20px; }
        .sb-applicant-group-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
        .sb-applicant-group-header h3 { margin: 0; font-size: 19px; color: #122c45; }
        .sb-applicant-count { background: #e8f0f6; border-radius: 20px; color: #34516b; font-size: 12px; font-weight: 750; padding: 6px 10px; }
        .sb-applicant-card { background: #fff; border: 1px solid #e3e8ef; border-radius: 15px; padding: 18px; margin-bottom: 12px; box-shadow: 0 5px 18px #14233808; min-width: 0; }
        .sb-applicant-card-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .sb-applicant-identity { display: flex; align-items: center; gap: 11px; min-width: 0; }
        .sb-applicant-rank { border-radius: 50%; display: grid; place-items: center; width: 36px; height: 36px; flex: 0 0 36px; background: #eaf1f6; font-weight: 800; color: #27445f; font-size: 13px; }
        .sb-applicant-name { font-size: 17px; color: #122c45; font-weight: 800; overflow-wrap: anywhere; }
        .sb-applicant-status { display: inline-flex; border-radius: 20px; padding: 5px 10px; background: #e8f0f6; color: #30485e; font-size: 11px; font-weight: 800; text-transform: capitalize; }
        .sb-status-shortlisted { background: #fff2d8; color: #8b5a12; }
        .sb-status-accepted { background: #dcfce7; color: #166534; }
        .sb-status-declined { background: #fce7e7; color: #9f3345; }
        .sb-applicant-score { flex-shrink: 0; text-align: right; background: #eef8f4; padding: 9px 12px; border-radius: 11px; color: #07664e; }
        .sb-applicant-score strong { display: block; font-size: 22px; line-height: 1.1; }
        .sb-applicant-score span { display: block; font-size: 11px; margin-top: 2px; }
        .sb-applicant-meta { font-size: 13px; color: #53677c; line-height: 1.5; display: flex; flex-wrap: wrap; gap: 5px 18px; margin-top: 13px; }
        .sb-applicant-skills { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
        .sb-applicant-skill { background: #edf6f3; border-radius: 16px; color: #07664e; padding: 5px 9px; font-size: 12px; font-weight: 700; }
        .sb-applicant-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 16px; padding-top: 14px; border-top: 1px solid #edf1f5; }
        .sb-applicant-action { border: 1px solid #cbd5e1; border-radius: 9px; background: #fff; color: #243f55; padding: 10px 13px; cursor: pointer; font-size: 13px; font-weight: 750; }
        .sb-applicant-action-primary { background: #0c806c; border-color: #0c806c; color: white; }
        .sb-applicant-action:disabled { cursor: default; opacity: .5; }
        .sb-applicant-action:hover:not(:disabled) { border-color: #0c806c; }
        .sb-applicant-action-danger { color: #ab3948; }
        .sb-applicant-modal { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 20px; box-sizing: border-box; }
        .sb-applicant-modal-backdrop { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: rgba(10, 24, 38, .67); cursor: pointer; }
        .sb-applicant-modal-panel { position: relative; background: #fff; border-radius: 17px; width: min(820px, 100%); max-height: min(90vh, 900px); max-height: min(90dvh, 900px); overflow-y: auto; box-shadow: 0 18px 55px #04142170; }
        .sb-applicant-modal-header { position: sticky; top: 0; z-index: 2; background: #fff; border-bottom: 1px solid #e3e8ef; padding: 16px 22px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .sb-applicant-modal-header h2 { margin: 0; font-size: 18px; }
        .sb-applicant-modal-body { padding: 22px; }
        @media (max-width: 640px) {
          .sb-applicant-filters > summary { padding: 15px; }
          .sb-applicant-filter-body { padding: 15px; }
          .sb-applicant-filter-grid { grid-template-columns: minmax(0, 1fr); }
          .sb-applicant-card { padding: 14px; }
          .sb-applicant-score strong { font-size: 19px; }
          .sb-applicant-meta { display: block; }
          .sb-applicant-meta > span { display: block; margin-top: 3px; }
          .sb-applicant-actions > button { flex: 1 1 auto; }
          .sb-applicant-modal { padding: 8px; }
          .sb-applicant-modal-panel { max-height: calc(100dvh - 16px); }
          .sb-applicant-modal-header, .sb-applicant-modal-body { padding: 15px; }
        }
        .sb-overview-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 14px; }
        .sb-stat { padding: 18px; border: 1px solid #e3e8ef; background: #fff; border-radius: 14px; }
        .sb-stat-value { font-size: 30px; font-weight: 800; color: #122c45; margin: 5px 0; }
        .sb-shortcuts { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
        .sb-shortcut { display: inline-block; padding: 11px 14px; color: #fff; background: #0c806c; text-decoration: none; border-radius: 9px; font-weight: 700; }
        .sb-profile-hero { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; background: linear-gradient(115deg, #14334b, #0b6e64); color: #fff; padding: 24px; border-radius: 17px; }
        .sb-profile-avatar { width: 90px; height: 90px; flex-shrink: 0; border-radius: 50%; object-fit: cover; border: 3px solid rgba(255,255,255,.7); }
        .sb-profile-avatar-empty { display: grid; place-items: center; color: #fff; background: #36556a; font-weight: 700; text-align: center; font-size: 13px; }
        .sb-profile-hero a { color: #0b4b43; background: #fff; text-decoration: none; font-weight: 800; border-radius: 9px; padding: 11px 14px; }
        .sb-profile-progress { background: #fff; border: 1px solid #e3e8ef; border-radius: 14px; padding: 18px; margin-top: 16px; }
        .sb-profile-progress-track { height: 9px; overflow: hidden; background: #e8edf2; border-radius: 30px; margin-top: 12px; }
        .sb-profile-progress-fill { height: 100%; background: #0c806c; border-radius: 30px; transition: width .2s; }
        .sb-profile-editor { display: grid; gap: 16px; margin-top: 16px; }
        .sb-profile-panel { background: #fff; border: 1px solid #e3e8ef; border-radius: 16px; padding: 23px; }
        .sb-profile-panel h2 { margin: 0 0 6px; color: #122c45; font-size: 20px; }
        .sb-profile-panel p { color: #52647a; margin-top: 0; }
        .sb-profile-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); gap: 12px; }
        .sb-profile-panel label { display: block; font-weight: 600; color: #223b50; }
        /* Form controls must fit inside their cards, including padding and borders. */
        .sb-profile-panel, .sb-profile-panel * { box-sizing: border-box; }
        .sb-profile-panel label, .sb-profile-panel p, .sb-profile-panel small,
        .sb-profile-panel input, .sb-profile-panel select, .sb-profile-panel textarea {
          min-width: 0; max-width: 100%;
        }
        .sb-profile-panel p, .sb-profile-panel small, .sb-profile-panel label {
          overflow-wrap: break-word;
        }
        .sb-profile-panel input[type="file"] {
          display: block; width: 100%; max-width: 100%; font-size: 14px;
        }
        .sb-profile-skills { display: flex; gap: 7px; flex-wrap: wrap; margin-top: 2px; }
        .sb-profile-skills span { border-radius: 30px; background: #e8f7f1; color: #07664e; padding: 6px 10px; font-size: 13px; font-weight: 700; }
        .sb-profile-savebar { display: flex; align-items: center; justify-content: space-between; gap: 15px; flex-wrap: wrap; padding: 16px 20px; background: #edf6f3; border: 1px solid #c9e7db; border-radius: 13px; }
        .sb-profile-preview-header { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; padding: 23px; background: #e8f7f1; border-radius: 14px; margin-bottom: 20px; }
        .sb-profile-preview-header h2 { margin: 6px 0; color: #133d37; }
        .sb-mobile-menu-toggle { display: none; }
        .sb-mobile-menu-panel { display: contents; }
        .sb-mobile-nav-link, .sb-mobile-nav-heading, .sb-mobile-menu-backdrop { display: none; }
        .sb-dashboard-content, .sb-profile-editor, .sb-profile-panel { min-width: 0; }
        .sb-dashboard-content img { max-width: 100%; }
        @media (max-width: 850px) {
          .sb-dashboard-shell { grid-template-columns: minmax(0, 1fr); gap: 15px; }
          .sb-dashboard-sidebar { position: static; padding: 12px; }
          .sb-dashboard-nav { flex-direction: row; overflow-x: auto; -webkit-overflow-scrolling: touch; }
          .sb-dashboard-link { white-space: nowrap; flex-shrink: 0; }
        }
        @media (max-width: 640px) {
          .sb-top-header { position: relative; z-index: 50; padding: 12px 16px !important; gap: 8px; align-items: center; }
          .sb-site-brand { flex: 1; min-width: 0; }
          .sb-site-brand strong { font-size: 21px !important; }
          .sb-mobile-menu-toggle {
            display: inline-flex; align-items: center; justify-content: center;
            flex-shrink: 0; width: 46px; height: 46px; min-width: 46px;
            border: 1px solid #69849c; border-radius: 11px;
            background: #34516b; color: #fff; cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
          .sb-mobile-menu-toggle svg { display: block; }
          .sb-mobile-menu-toggle:hover { background: #41647e; }
          .sb-mobile-menu-toggle:focus-visible {
            outline: 3px solid #66e2b9; outline-offset: 3px;
          }
          .sb-mobile-menu-backdrop[data-open="true"] {
            display: block; position: fixed; inset: 0; z-index: 45;
            width: 100%; height: 100%; padding: 0; border: 0;
            background: rgba(7, 19, 31, 0.52); cursor: default;
          }
          /* The menu floats below the logo, rather than stretching the whole header. */
          .sb-mobile-menu-panel {
            display: none; position: absolute; left: 0; right: 0; top: calc(100% - 1px);
            z-index: 55; box-sizing: border-box; padding: 12px;
            max-height: calc(100vh - 78px); max-height: calc(100dvh - 78px);
            overflow-y: auto; overscroll-behavior: contain;
            background: #122c45; border-top: 1px solid #34516b;
            border-radius: 0 0 16px 16px;
            box-shadow: 0 16px 32px rgba(4, 19, 33, .28);
            scrollbar-width: thin; scrollbar-color: #678096 #122c45;
          }
          .sb-mobile-menu-panel[data-open="true"] { display: block; }
          .sb-header-nav {
            display: flex !important; flex-direction: column; align-items: stretch !important;
            flex-wrap: nowrap !important; gap: 5px !important;
            width: 100%; padding: 0; margin: 0;
          }
          .sb-header-nav > button,
          .sb-header-nav .sb-mobile-nav-link {
            box-sizing: border-box; display: flex; width: 100%; min-height: 44px;
            margin: 0 !important; padding: 10px 14px; align-items: center;
            text-align: left; border-radius: 9px; font-size: 14px; line-height: 1.3;
            font-weight: 700; -webkit-tap-highlight-color: transparent;
          }
          .sb-header-nav .sb-mobile-nav-link,
          .sb-header-nav .sb-mobile-nav-link:visited {
            background: #34516b; color: #f8fafc !important;
            text-decoration: none !important;
          }
          .sb-header-nav .sb-mobile-nav-link:hover { background: #42627c; }
          .sb-header-nav .sb-mobile-nav-link[aria-current="page"] {
            background: #0c806c; border-left: 3px solid #66e2b9;
            padding-left: 11px; color: #fff !important;
          }
          .sb-header-nav > button:focus-visible,
          .sb-header-nav .sb-mobile-nav-link:focus-visible,
          .sb-header-account button:focus-visible {
            outline: 2px solid #66e2b9; outline-offset: 2px;
          }
          .sb-header-nav .sb-mobile-nav-heading {
            display: block; margin: 5px 0 0; padding: 12px 8px 5px;
            border-top: 1px solid rgba(185, 215, 230, .17);
            text-transform: uppercase; letter-spacing: .06em;
            color: #b9d7e6; font-size: 11px; font-weight: 800;
          }
          .sb-header-account {
            display: block; width: 100%; box-sizing: border-box;
            margin-top: 12px; padding: 12px 0 2px;
            border-top: 1px solid rgba(185, 215, 230, .22);
            font-size: 13px; line-height: 1.4;
          }
          .sb-mobile-account-identity {
            display: flex; align-items: center; gap: 9px; min-height: 36px;
            color: #f8fafc; overflow-wrap: anywhere;
          }
          .sb-header-account .sb-mobile-account-identity img {
            margin-right: 0 !important;
          }
          .sb-header-account button {
            width: 100%; min-height: 44px; margin: 10px 0 0 !important;
            text-align: left; border-radius: 9px;
          }
          .sb-main-content { padding: 18px 12px 28px !important; }
          .sb-welcome-title { font-size: 29px; line-height: 1.15; margin: 10px 0 12px; }
          .sb-hero-lead { font-size: 15px; line-height: 1.45; margin: 0 0 20px; }
          .sb-signin-card { max-width: none !important; padding: 20px 16px !important; }
          .sb-signin-card h2 { font-size: 23px; line-height: 1.2; margin-top: 0; }
          .sb-signin-card input, .sb-profile-panel input, .sb-profile-panel select, .sb-profile-panel textarea { font-size: 16px; }
          .sb-dashboard-sidebar { display: none; }
          .sb-dashboard-nav { gap: 5px; scrollbar-width: thin; }
          .sb-dashboard-link { min-height: 44px; padding: 9px 12px; display: inline-flex; align-items: center; background: #f5f7fa; }
          .sb-dashboard-content h1 { font-size: 26px; line-height: 1.2; }
          .sb-dashboard-content > section { max-width: 100%; }
          .sb-overview-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
          .sb-stat { padding: 12px; }
          .sb-stat-value { font-size: 25px; }
          .sb-profile-hero { padding: 16px; }
          .sb-profile-panel { padding: 16px; }
          .sb-profile-fields > label { min-width: 0; }
          .sb-profile-panel input[type="date"],
          .sb-profile-panel input[type="text"],
          .sb-profile-panel textarea { width: 100%; max-width: 100%; }
          .sb-profile-fields { grid-template-columns: minmax(0, 1fr); }
          .sb-profile-savebar, .sb-profile-preview-header { padding: 14px; }
          .sb-profile-panel input[type="file"] { max-width: 100%; }
          .sb-profile-preview-header .sb-shortcut { width: 100%; text-align: center; box-sizing: border-box; }
          .sb-shortcut { min-height: 44px; box-sizing: border-box; }
          .sb-main-content button { min-height: 42px; }
        }
        @media (max-width: 360px) {
          .sb-top-header { padding: 10px 12px !important; }
          .sb-main-content { padding: 14px 10px 24px !important; }
          .sb-signin-card { padding: 16px 14px !important; }
          .sb-welcome-title { font-size: 27px; }
          .sb-stat { padding: 10px; }
        }
      `}</style>
      <header className="sb-top-header" style={css.nav}>
        <div className="sb-site-brand">
          <strong style={{ fontSize: 24 }}>
            SkillBridge{' '}
            <span style={{ color: '#66e2b9' }}>SA</span>
          </strong>
          <div style={{ fontSize: 12, opacity: 0.8 }}>
            From skills to opportunity
          </div>
        </div>

        <button
          type="button"
          className="sb-mobile-menu-toggle"
          aria-controls="sb-mobile-menu-panel"
          aria-expanded={mobileMenuOpen}
          ref={mobileMenuToggleRef}
          onClick={() => setMobileMenuOpen(open => !open)}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          title={mobileMenuOpen ? 'Close menu' : 'Open menu'}
        >
          <svg aria-hidden="true" focusable="false" width="25" height="25" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
            {mobileMenuOpen ? (
              <path d="M5 5L19 19M19 5L5 19" />
            ) : (
              <path d="M4 6H20M4 12H20M4 18H20" />
            )}
          </svg>
        </button>
        <div id="sb-mobile-menu-panel" className="sb-mobile-menu-panel" data-open={mobileMenuOpen}>
        <nav
          id="sb-top-navigation"
          className="sb-header-nav"
          data-open={mobileMenuOpen}
          aria-label="Main navigation"
          style={{
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            flexWrap: 'wrap'
          }}
        >
          <button
            type="button"
            style={{
              ...css.button,
              background: skillbridgeInfoPage === 'home'
                ? '#177e70' : '#34516b'
            }}
            onClick={() => { setSkillbridgeInfoPage('home'); setMobileMenuOpen(false); }}
          >
            Home
          </button>
          <button
            type="button"
            style={{
              ...css.button,
              background: skillbridgeInfoPage === 'about'
                ? '#177e70' : '#34516b'
            }}
            onClick={() => { setSkillbridgeInfoPage('about'); setMobileMenuOpen(false); }}
          >
            About Us
          </button>
          <button
            type="button"
            style={{
              ...css.button,
              background: skillbridgeInfoPage === 'help'
                ? '#177e70' : '#34516b'
            }}
            onClick={() => { setSkillbridgeInfoPage('help'); setMobileMenuOpen(false); }}
          >
            Help
          </button>
          {user ? (
            <>
              <span className="sb-mobile-nav-heading">My workspace</span>
              {navigation.map(item => (
                <Link
                  key={item.slug}
                  href={'/dashboard/' + item.slug}
                  className="sb-mobile-nav-link"
                  aria-current={section === item.slug ? 'page' : undefined}
                  onClick={() => { setSkillbridgeInfoPage('home'); setMobileMenuOpen(false); }}
                >
                  {item.label}
                </Link>
              ))}
            </>
          ) : (
            <>
              <Link className="sb-mobile-nav-link" href="/#sign-in"
                onClick={() => { setSkillbridgeInfoPage('home'); setMobileMenuOpen(false); }}>
                Sign in
              </Link>
              <Link className="sb-mobile-nav-link" href="/register"
                onClick={() => setMobileMenuOpen(false)}>
                Create an account
              </Link>
            </>
          )}
        </nav>
        {user && (
          <div className="sb-header-account" data-open={mobileMenuOpen}>
            <span className="sb-mobile-account-identity">
            {user.role === 'SEEKER' && profile.profilePictureUrl && (
              <img
                src={profile.profilePictureUrl}
                alt="Profile"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  verticalAlign: 'middle',
                  marginRight: 10
                }}
              />
            )}
            <span>{user.name} - {user.role}</span>
            </span>
            <button
              style={{
                ...css.button,
                background: '#34516b',
                marginLeft: 12
              }}
              onClick={() => { setMobileMenuOpen(false); logout(); }}
            >
              Log out
            </button>
          </div>
        )}
        </div>
      </header>
      {mobileMenuOpen && (
        <button
          className="sb-mobile-menu-backdrop"
          data-open="true"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <main className="sb-main-content" style={css.main}>
        {skillbridgeInfoPage === 'about' ? (
          <section style={css.card}>
            <h1>About SkillBridge SA</h1>
            <p><strong>From skills to opportunity.</strong></p>
            <p>
              SkillBridge SA is a youth employment and work-readiness
              platform designed to connect South African students and
              young job seekers with meaningful career opportunities.
            </p>
            <h2>Our Mission</h2>
            <p>
              To bridge the gap between education and employment by
              helping young people showcase their skills, qualifications
              and practical experience.
            </p>
            <h2>Why SkillBridge SA?</h2>
            <p>
              Many young people face the experience paradox: employers
              require experience, but gaining that experience often
              requires getting a job first.
            </p>
            <p>
              SkillBridge SA helps job seekers discover opportunities
              such as micro-internships, vacation work and entry-level
              jobs, while employers can find and review applicants.
            </p>
            <h2>Our Vision</h2>
            <p>
              A South Africa where young people have better access to
              opportunities that help them develop skills and build
              their careers.
            </p>
            <h2>Meet Team Hexcode</h2>
            <p>
              SkillBridge SA was developed by Zonke Mpini,
              Yamkelani Gqokoma, Siphamandla Klaas,
              Thembalethu Sambo and Inam Khwetana.
            </p>
            <button
              type="button"
              style={css.button}
              onClick={() => setSkillbridgeInfoPage('home')}
            >
              Back to Home
            </button>
          </section>
        ) : skillbridgeInfoPage === 'help' ? (
          <section style={css.card}>
            <h1>Help &amp; Support</h1>
            <p>
              Welcome to the SkillBridge SA Help Centre.
              Find answers to frequently asked questions below.
            </p>

            <h2>For Job Seekers</h2>
            <details>
              <summary>How do I create an account?</summary>
              <p>
                Select Register, enter your information and choose
                the Job Seeker account type.
              </p>
            </details>
            <details>
              <summary>How do I apply for an opportunity?</summary>
              <p>
                Sign in, browse or search available opportunities
                and select Apply on a suitable listing.
              </p>
            </details>
            <details>
              <summary>How do I upload certificates?</summary>
              <p>
                Open your job seeker profile and use the certificate
                upload feature. Supported formats are PDF, JPG and PNG,
                with a maximum file size of 5 MB.
              </p>
            </details>
            <details>
              <summary>How do I track my applications?</summary>
              <p>
                Check your dashboard to see whether an application
                is Applied, Shortlisted, Accepted or Declined.
              </p>
            </details>

            <h2>For Employers</h2>
            <details>
              <summary>How do I post an opportunity?</summary>
              <p>
                Sign in using an employer account and use the
                opportunity posting form on your dashboard.
              </p>
            </details>
            <details>
              <summary>How do I review applicants?</summary>
              <p>
                Open your employer dashboard to view applications,
                filter candidates, inspect available applicant
                profiles and update application statuses.
              </p>
            </details>
            <details>
              <summary>Can I close an opportunity?</summary>
              <p>
                Yes. Use Close Opportunity on an opportunity
                that you posted.
              </p>
            </details>

            <h2>Account &amp; Notifications</h2>
            <details>
              <summary>Why am I not receiving email notifications?</summary>
              <p>
                Email notifications depend on the email service
                configuration. You can always check your application
                status in your dashboard.
              </p>
            </details>

            <p style={{ marginTop: 24 }}>
              Need additional assistance? Please contact the
              SkillBridge SA team through its official support
              channel once available.
            </p>
            <button
              type="button"
              style={css.button}
              onClick={() => setSkillbridgeInfoPage('home')}
            >
              Back to Home
            </button>
          </section>
        ) : (
          <>
        {!user ? (
          isDashboardRoute ? (
            <section style={css.card} role="status">
              {restoringSession ? 'Checking your session...' : 'Redirecting to sign in...'}
            </section>
          ) : (
          <>
            <h1 className="sb-welcome-title">Find your next opportunity.</h1>
            <p className="sb-hero-lead">
              Micro-internships, vacation work and entry-level
              jobs for South African youth.
            </p>

            <section
              id="sign-in"
              className="sb-signin-card"
              style={{
                ...css.card,
                maxWidth: 480
              }}
            >
              <h2>Sign in to SkillBridge SA</h2>
              <p>
                Welcome back! Enter your registered account details.
              </p>

              <form onSubmit={login}>
                <label htmlFor="email">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  style={css.input}
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  autoComplete="email"
                  required
                />

                <label htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  style={css.input}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />

                <p style={{ textAlign: 'right', marginTop: 8, marginBottom: 16 }}>
                  <Link href="/forgot-password">
                    Forgot Password?
                  </Link>
                </p>

                <button
                  type="submit"
                  style={{
                    ...css.button,
                    width: '100%',
                    opacity: loading ? 0.7 : 1
                  }}
                  disabled={loading}
                >
                  {loading ? 'Signing in...' : 'Sign in'}
                </button>
              </form>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0 8px' }}>
                <div style={{ height: 1, background: '#dbe3ed', flex: 1 }} />
                <span style={{ color: '#52647a', fontSize: 13 }}>or continue with</span>
                <div style={{ height: 1, background: '#dbe3ed', flex: 1 }} />
              </div>
              <GoogleAuthPanel onAuthenticated={acceptGoogleSession} />

              <p
                style={{
                  textAlign: 'center',
                  marginTop: 20
                }}
              >
                Don't have an account?{' '}
                <Link href="/register">
                  Create an account
                </Link>
              </p>
            </section>
          </>
          )
        ) : (
          <div className="sb-dashboard-shell">
            <aside className="sb-dashboard-sidebar" aria-label="Dashboard navigation">
              <p style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase', fontWeight: 800, marginTop: 0 }}>My workspace</p>
              <nav className="sb-dashboard-nav" aria-label="Account pages">
                {navigation.map(item => (
                  <Link
                    key={item.slug}
                    href={'/dashboard/' + item.slug}
                    className="sb-dashboard-link"
                    aria-current={section === item.slug ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
              <p style={{ fontSize: 12, color: '#64748b', borderTop: '1px solid #e3e8ef', marginTop: 20, paddingTop: 14 }}>
                Signed in as {user.role.toLowerCase()}
              </p>
            </aside>
            <div className="sb-dashboard-content">
            <h1>
              {section === 'overview'
                ? 'Welcome, ' + user.name.split(' ')[0]
                : isProfilePreview
                ? 'Preview My Profile'
                : navigation.find(item => item.slug === section)?.label || 'Dashboard'}
            </h1>
            <p style={{ color: '#64748b' }}>
              {isProfilePreview ? 'This is what employers see when reviewing your application.' : navigation.find(item => item.slug === section)?.description || 'Your SkillBridge workspace'}
            </p>
            {section === 'overview' && (
              <>
                <div className="sb-overview-stats">
                  {(user.role === 'SEEKER' ? [
                    ['Available opportunities', jobs.length],
                    ['My applications', applications.length],
                    ['Recommended jobs', recommendedMatches.length],
                    ['My certificates', certificates.length]
                  ] : user.role === 'EMPLOYER' ? [
                    ['My opportunities', jobs.length],
                    ['Applicants', applications.length],
                    ['Open opportunities', jobs.filter(job => job.status !== 'CLOSED').length],
                    ['Pending approval', jobs.filter(job => job.status === 'PENDING').length]
                  ] : [
                    ['Jobs to review', jobs.filter(job => job.status === 'PENDING').length],
                    ['All opportunities', jobs.length],
                    ['Applications', applications.length]
                  ]).map(([label, value]) => (
                    <div className="sb-stat" key={label}>
                      <div style={{ color: '#64748b', fontSize: 14 }}>{label}</div>
                      <div className="sb-stat-value">{value}</div>
                    </div>
                  ))}
                </div>
                <section style={{...css.card, marginTop: 20}}>
                  <h2>What would you like to do?</h2>
                  <p>Choose a page below, or use the navigation menu.</p>
                  <div className="sb-shortcuts">
                    {navigation.filter(item => item.slug !== 'overview').slice(0, 4).map(item => (
                      <Link className="sb-shortcut" key={item.slug} href={'/dashboard/' + item.slug}>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* Existing forms and API actions appear on their dedicated pages. */}
            {user.role === 'SEEKER' && section === 'profile' && (
              <div>
                <section className="sb-profile-hero" aria-label="Your professional profile">
                  {profile.profilePictureUrl ? (
                    <img src={profile.profilePictureUrl} alt="Your profile picture" className="sb-profile-avatar" />
                  ) : (
                    <div className="sb-profile-avatar sb-profile-avatar-empty">No photo</div>
                  )}
                  <div style={{flex: 1, minWidth: 170}}>
                    <p style={{fontSize: 12, fontWeight: 800, letterSpacing: 1.2, margin: '0 0 8px', color:'#bdeadd'}}>MY PROFESSIONAL PROFILE</p>
                    <h2 style={{margin: '0 0 6px', fontSize: 26, color:'#fff'}}>{profile.name || 'Build your SkillBridge profile'}</h2>
                    <p style={{margin: 0, color:'#e7f7f3'}}>{publicProfileLocation(profile) || 'Add your city and province'} · {profile.educationLevel || 'Add your qualification'}</p>
                  </div>
                  <Link href="/dashboard/profile-preview">Employer Preview</Link>
                </section>

                <section className="sb-profile-progress" aria-label="Profile completion">
                  <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap: 8}}>
                    <strong>Profile completion</strong>
                    <strong style={{color:'#08735b'}}>{profileCompletion}%</strong>
                  </div>
                  <div className="sb-profile-progress-track" role="progressbar" aria-label="Profile completion" aria-valuenow={profileCompletion} aria-valuemin={0} aria-valuemax={100}>
                    <div className="sb-profile-progress-fill" style={{width: `${profileCompletion}%`}} />
                  </div>
                  <p style={{fontSize: 13, color:'#52647a', marginBottom:0}}>
                    {profileCompleted} of 6 essential details filled in. A saved professional profile is required before applying.
                    Your photo, nationality, proof document, academic average and work history are optional.
                    {profileHasUnsavedChanges ? ' Save your changes to update the employer preview.' : ''}
                  </p>
                </section>

                <form onSubmit={saveProfile} className="sb-profile-editor">
                  <section className="sb-profile-panel">
                    <h2>Personal information</h2>
                    <p>Help employers understand who you are and where you are based.</p>
                    <div className="sb-profile-fields">
                      {([
                        ['name', 'Full name'],
                        ['availability', 'Availability']
                      ] as const).map(([key, label]) => (
                        <label key={key}>
                          {label}
                          <input
                            style={css.input}
                            value={profile[key]}
                            onChange={e => setProfile({...profile, [key]: e.target.value})}
                            required={key === 'name'}
                          />
                        </label>
                      ))}
                    </div>
                  </section>

                  <section className="sb-profile-panel">
                    <h2>Address and location</h2>
                    <p>Enter your full address for your own records. Employers will only see and search your suburb, city and province. Your street address and postal code are private.</p>
                    <div className="sb-profile-fields">
                      <label>
                        Street address (private, optional)
                        <input style={css.input} autoComplete="street-address"
                          value={profile.streetAddress}
                          onChange={e => setProfile({...profile, streetAddress: e.target.value})}
                          placeholder="House number and street name" />
                      </label>
                      <label>
                        Suburb or area
                        <input style={css.input} value={profile.suburb}
                          onChange={e => setProfile({...profile, suburb: e.target.value})}
                          placeholder="e.g. Bellville" />
                      </label>
                      <label>
                        City or town
                        <input style={css.input} value={profile.city} autoComplete="address-level2"
                          onChange={e => setProfile({...profile, city: e.target.value})}
                          placeholder="e.g. Cape Town" />
                      </label>
                      <label>
                        Province
                        <select style={css.input} value={profile.province}
                          onChange={e => setProfile({...profile, province: e.target.value})}>
                          <option value="">Select province</option>
                          {['Eastern Cape','Free State','Gauteng','KwaZulu-Natal','Limpopo','Mpumalanga','Northern Cape','North West','Western Cape'].map(province => (
                            <option key={province} value={province}>{province}</option>
                          ))}
                          <option value="Other">Outside South Africa / Other</option>
                        </select>
                      </label>
                      <label>
                        Postal code (private, optional)
                        <input style={css.input} value={profile.postalCode} autoComplete="postal-code"
                          onChange={e => setProfile({...profile, postalCode: e.target.value})}
                          placeholder="e.g. 7530" />
                      </label>
                    </div>
                  </section>

                  <section className="sb-profile-panel">
                    <h2>About me</h2>
                    <p>Introduce yourself in your own words. Describe what you enjoy doing, what you have built and the opportunities you want.</p>
                    <label>
                      Professional summary
                      <textarea
                        style={css.input}
                        rows={5}
                        value={profile.bio}
                        onChange={e => setProfile({...profile, bio: e.target.value})}
                        placeholder="I enjoy building practical solutions and learning new technologies. My strengths include..."
                        maxLength={3000}
                      />
                    </label>
                  </section>

                  <section className="sb-profile-panel">
                    <h2>Skills and strengths</h2>
                    <p>Add your abilities once. SkillBridge uses your saved skills to explain which jobs could be relevant.</p>
                    <SkillPicker value={profile.skills}
                      onChange={skills => setProfile({...profile, skills})} />
                  </section>

                  <section className="sb-profile-panel">
                    <h2>Education</h2>
                    <p>Add your university, college or other institution, qualification and results. Your academic average is optional and is not used as the sole hiring criterion.</p>
                    <div className="sb-profile-fields">
                      <label>
                        University / college / institution
                        <input
                          style={css.input}
                          value={profile.university}
                          onChange={e => setProfile({...profile, university: e.target.value})}
                          placeholder="e.g. University of the Western Cape"
                        />
                      </label>
                      <label>
                        Highest qualification
                        <input
                          style={css.input}
                          value={profile.educationLevel}
                          onChange={e => setProfile({...profile, educationLevel: e.target.value})}
                          placeholder="For example: BSc Computer Science"
                        />
                      </label>
                      <label>
                        Study status
                        <select style={css.input} value={profile.studyStatus}
                          onChange={e => setProfile({...profile, studyStatus: e.target.value})}>
                          <option value="">Not specified</option>
                          <option value="IN_PROGRESS">Currently studying</option>
                          <option value="COMPLETED">Completed</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </label>
                      <label>
                        Graduation year (actual or expected)
                        <input style={css.input} type="number" min="1950" max="2100" step="1"
                          value={profile.graduationYear ?? ''}
                          onChange={e => setProfile({...profile, graduationYear: e.target.value === '' ? null : Number(e.target.value)})}
                          placeholder="e.g. 2027" />
                      </label>
                      <label>
                        Academic average (%) (optional)
                        <input
                          style={css.input}
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={profile.academicAverage ?? ''}
                          onChange={e => setProfile({
                            ...profile,
                            academicAverage: e.target.value === '' ? null : Number(e.target.value)
                          })}
                          placeholder="Optional"
                        />
                      </label>
                    </div>
                  </section>

                  <section className="sb-profile-panel">
                    <h2>Nationality and private proof</h2>
                    <p>You may choose to enter your nationality and upload supporting evidence. This information is private and is not visible to employers. Proof is not required to apply for jobs.</p>
                    <label>
                      Nationality (optional)
                      <input list="nationality-options" style={css.input}
                        maxLength={80} value={profile.nationality}
                        placeholder="e.g. South African"
                        onChange={e => setProfile({...profile, nationality: e.target.value})} />
                      <datalist id="nationality-options">
                        {['South African','Zimbabwean','Namibian','Botswanan','Lesotho','Mozambican','Malawian','Zambian','Nigerian','Congolese','Other'].map(option => (
                          <option value={option} key={option} />
                        ))}
                      </datalist>
                    </label>
                    <div style={{marginTop:14, display:'grid', gap:9}}>
                      <label htmlFor="nationality-proof-file">Proof document (PDF, JPG or PNG, up to 5 MB)</label>
                      <input id="nationality-proof-file" type="file" accept="application/pdf,image/jpeg,image/png"
                        onChange={e => setNationalityProofFile(e.target.files?.[0] || null)} />
                      <p style={{fontSize:13, margin:0}}>
                        {profile.hasNationalityProof ? 'Private document saved. It is not shared with employers.' : 'No proof uploaded.'}
                        {nationalityProofFile ? ` Selected: ${nationalityProofFile.name}` : ''}
                      </p>
                      <div style={{display:'flex', gap:10, flexWrap:'wrap'}}>
                        <button type="button" style={css.button} disabled={!nationalityProofFile || uploadingNationalityProof}
                          onClick={() => void uploadNationalityProof()}>
                          {uploadingNationalityProof ? 'Uploading...' : 'Upload private proof'}
                        </button>
                        {profile.hasNationalityProof && <>
                          <button type="button" onClick={() => void downloadNationalityProof()}>Download my proof</button>
                          <button type="button" onClick={() => void removeNationalityProof()}>Delete proof</button>
                        </>}
                      </div>
                      <small style={{color:'#52647a', display:'block', lineHeight:1.5}}>Save your nationality before uploading. The proof document is private and optional.</small>
                    </div>
                  </section>

                  <section className="sb-profile-panel">
                    <h2>Profile picture</h2>
                    <p>Your photo is optional and does not affect matching. You can use JPG, PNG or WebP, up to 3 MB.</p>
                    <input
                      type="file"
                      aria-label="Choose profile picture"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={e => chooseProfilePicture(e.target.files?.[0] || null)}
                    />
                    <p style={{fontSize: 13, margin: '8px 0'}}>
                      {pictureFile ? `Selected: ${pictureFile.name}` : 'Choose a picture to upload.'}
                    </p>
                    {pictureError && <p role="alert" style={{color:'#b91c1c'}}>{pictureError}</p>}
                    <button
                      type="button"
                      style={css.button}
                      disabled={!pictureFile || uploadingPicture}
                      onClick={uploadProfilePicture}
                    >
                      {uploadingPicture ? 'Uploading...' : 'Upload Picture'}
                    </button>
                  </section>

                  <div className="sb-profile-savebar">
                    <div>
                      <strong>Ready to update your professional profile?</strong>
                      <p style={{margin: '4px 0 0', fontSize: 13, color:'#52647a'}}>Save changes before using Employer Preview.</p>
                    </div>
                    <button type="submit" style={css.button} disabled={savingProfile}>
                      {savingProfile ? 'Saving...' : 'Save Profile'}
                    </button>
                  </div>
                </form>
                <AccountContactSummary token={token} />
                <div style={{marginTop:16}}>
                  <WorkExperienceEditor entries={experiences}
                    onSave={saveExperience} onRemove={removeExperience} />
                </div>
              </div>
            )}
            {isProfilePreview && (
              <section style={css.card}>
                <div className="sb-profile-preview-header">
                  <div>
                    <p style={{fontSize: 12, letterSpacing: 1, fontWeight: 800, color:'#07664e', margin:0}}>VIEW ONLY · EMPLOYER PREVIEW</p>
                    <h2>Your professional profile</h2>
                    <p style={{color:'#34516b', fontSize:14, margin:0}}>This is how your saved profile appears to employers reviewing your applications.</p>
                  </div>
                  <Link href="/dashboard/profile" className="sb-shortcut">Back to Edit Profile</Link>
                </div>
                <CandidateProfileView profile={savedProfile} certificates={certificates} experience={experiences} onViewCertificate={id => void viewCertificate(id)} />
                <p style={{fontSize:13, color:'#52647a', borderTop:'1px solid #e3e8ef', marginTop:20, paddingTop:12}}>
                  Your email address, phone number, password and login information are not shown here. Only employers receiving an application can view your profile through SkillBridge.
                </p>
              </section>
            )}
            {section === 'contact' && (['SEEKER', 'EMPLOYER'].includes(user.role) ? (
              <ContactPreferences token={token} role={user.role} />
            ) : null)}
            {user.role === 'SEEKER' && section === 'certificates' && (
              <section style={css.card}>
                <h2>My Certificates</h2>
                <p>
                  Upload qualifications and supporting documents.
                  Documents are available to employers reviewing your applications.
                </p>

                <form onSubmit={uploadCertificate}>
                  <label>
                    Certificate title
                    <input
                      style={css.input}
                      value={certificateTitle}
                      onChange={e => setCertificateTitle(e.target.value)}
                      placeholder="e.g. National Senior Certificate"
                      maxLength={150}
                      required
                    />
                  </label>

                  <label>
                    Issuing organisation
                    <input
                      style={css.input}
                      value={certificateIssuer}
                      onChange={e => setCertificateIssuer(e.target.value)}
                      placeholder="e.g. Department of Basic Education"
                      maxLength={150}
                    />
                  </label>

                  <label>
                    Select document (PDF, JPG or PNG)
                    <input
                      style={css.input}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={e =>
                        setCertificateFile(e.target.files?.[0] || null)
                      }
                      required
                    />
                  </label>

                  <p style={{fontSize:12}}>
                    Maximum file size: 5 MB.
                  </p>

                  <button
                    type="submit"
                    style={css.button}
                    disabled={uploadingCertificate}
                  >
                    {uploadingCertificate
                      ? 'Uploading...'
                      : 'Upload Certificate'}
                  </button>
                </form>

                <h3>Uploaded Documents</h3>

                {certificates.length === 0 && (
                  <p>No certificates uploaded yet.</p>
                )}

                {certificates.map(certificate => (
                  <div
                    key={certificate.id}
                    style={{
                      padding: 12,
                      marginBottom: 10,
                      border: '1px solid #ddd',
                      borderRadius: 8
                    }}
                  >
                    <strong>{certificate.title}</strong>
                    <p>
                      Issuer: {certificate.issuer || 'Not specified'}
                    </p>
                    <p>File: {certificate.originalFilename}</p>
                    <button
                      type="button"
                      style={css.button}
                      onClick={() => void viewCertificate(certificate.id)}
                    >
                      View / Download
                    </button>
                  </div>
                ))}
              </section>
            )}
            {user.role === 'EMPLOYER' && section === 'post-job' && (
              <section style={css.card} className="sb-job-form-card">
                <p className="sb-job-form-intro">
                  Tell candidates about the opportunity and the skills needed.
                  Your listing will be reviewed before it becomes public.
                </p>

                <form className="sb-job-form"
                  onSubmit={e => {
                    e.preventDefault();
                    void action('/api/jobs', 'POST', form);
                  }}
                >
                  <div className="sb-job-form-grid">
                    {(
                      [
                        'title',
                        'company',
                        'location',
                        'type',
                        'skills'
                      ] as const
                    ).map(key => (
                      <label key={key}>
                        {({
                          title: 'Job title',
                          company: 'Company name',
                          location: 'Job location',
                          type: 'Opportunity type',
                          skills: 'Required skills'
                        } as const)[key]}
                        <input
                          style={css.input}
                          value={form[key]}
                          onChange={e =>
                            setForm({
                              ...form,
                              [key]: e.target.value
                            })
                          }
                          required={key !== 'skills'}
                          placeholder={({
                            title: 'e.g. Junior Data Analyst',
                            company: 'e.g. Example Company',
                            location: 'e.g. Cape Town, Western Cape',
                            type: 'e.g. Micro-internship',
                            skills: 'e.g. Python, Excel, Communication'
                          } as const)[key]}
                        />
                      </label>
                    ))}
                  </div>

                  <div className="sb-job-form-grid sb-job-form-grid-secondary">
                    <label>
                      Experience level
                      <select
                        style={css.input}
                        value={form.experienceLevel}
                        onChange={e => setForm({
                          ...form,
                          experienceLevel: e.target.value
                        })}
                      >
                        <option value="NONE">No experience required</option>
                        <option value="ENTRY">Entry level</option>
                        <option value="JUNIOR">Junior</option>
                        <option value="MID">Mid-level</option>
                        <option value="SENIOR">Senior</option>
                      </select>
                    </label>

                    <label>
                      Minimum years of experience
                      <input
                        style={css.input}
                        type="number"
                        min="0"
                        max="50"
                        step="1"
                        value={form.minimumExperienceYears}
                        onChange={e => setForm({
                          ...form,
                          minimumExperienceYears: Number(e.target.value)
                        })}
                        required
                      />
                    </label>

                    <label>
                      Education requirement
                      <select
                        style={css.input}
                        value={form.educationRequirement}
                        onChange={e => setForm({
                          ...form,
                          educationRequirement: e.target.value
                        })}
                      >
                        <option value="ANY">No qualification required</option>
                        <option value="MATRIC">Matric / Grade 12</option>
                        <option value="CERTIFICATE">Certificate</option>
                        <option value="DIPLOMA">Diploma</option>
                        <option value="DEGREE">Degree</option>
                        <option value="POSTGRAD">Postgraduate</option>
                      </select>
                    </label>
                  </div>

                  <label className="sb-job-description">
                    Opportunity description
                    <textarea
                      style={css.input}
                      rows={6}
                      placeholder="Describe the responsibilities, expected skills, working arrangements and how candidates will benefit."
                      value={form.description}
                      onChange={e =>
                        setForm({
                          ...form,
                          description: e.target.value
                        })
                      }
                      required
                    />
                  </label>

                  <div className="sb-job-form-footer">
                    <button
                      type="submit"
                      style={css.button}
                    >
                      Submit for admin approval
                    </button>
                    <span>Your opportunity will appear to seekers after approval.</span>
                  </div>
                </form>
              </section>
            )}

            {isJobsSection && user.role !== 'ADMIN' && (
              <>
            <h2>
              {user.role === 'ADMIN'
                ? 'Review opportunities'
                : 'Opportunities'}
            </h2>

                        {user.role === 'SEEKER' && (
              <section style={css.card}>
                <h2>Find Opportunities</h2>
                <div style={{display:'flex', flexWrap:'wrap', gap:10, marginBottom:14}} aria-label="Opportunity views">
                  <Link href="/dashboard/opportunities" aria-current={!recommendedTab ? 'page' : undefined}
                    style={{...css.button, textDecoration:'none', background: !recommendedTab ? '#0c806c' : '#34516b'}}>
                    All Opportunities
                  </Link>
                  <Link href="/dashboard/opportunities?tab=recommended" aria-current={recommendedTab ? 'page' : undefined}
                    style={{...css.button, textDecoration:'none', background: recommendedTab ? '#0c806c' : '#34516b'}}>
                    Recommended for You ({recommendedMatches.length})
                  </Link>
                </div>
                {recommendedTab && (
                  <p style={{fontSize:14, color:'#52647a'}}>
                    Recommendations are ranked by overlap with the skills you saved in My Profile. They are not a hiring decision and do not guarantee eligibility.
                    {' '}<Link href="/dashboard/profile">Update your skills</Link>
                  </p>
                )}

                <p>
                  Search for work matching your skills
                  and career interests.
                </p>

                <div style={{ marginBottom: 15 }}>
                  <label htmlFor="job-search">
                    Search by skill or job title
                  </label>

                  <input
                    id="job-search"
                    style={css.input}
                    type="search"
                    placeholder="e.g. Excel, Python, Data Analyst"
                    value={jobSearch}
                    onChange={event =>
                      setJobSearch(event.target.value)
                    }
                  />
                </div>

                <div style={{ marginBottom: 15 }}>
                  <label htmlFor="job-field">
                    Field of interest
                  </label>

                  <select
                    id="job-field"
                    style={css.input}
                    value={jobField}
                    onChange={event =>
                      setJobField(event.target.value)
                    }
                  >
                    <option value="ALL">All fields</option>
                    <option value="DATA">Data Science & Analytics</option>
                    <option value="IT">IT & Software Development</option>
                    <option value="FINANCE">Business & Finance</option>
                    <option value="ADMIN">Administration & Customer Service</option>
                    <option value="DESIGN">Design & Creative</option>
                    <option value="EDUCATION">Education & Training</option>
                  </select>
                </div>

                <button
                  type="button"
                  style={css.button}
                  onClick={() => {
                    setJobSearch('');
                    setJobField('ALL');
                  }}
                >
                  Clear Search
                </button>

                <p style={{ marginTop: 15 }}>
                  Showing {displayedJobs.length} {recommendedTab ? 'recommended opportunities' : `of ${jobs.length} opportunities`}
                </p>
              </section>
            )}

            {user.role === 'SEEKER' && displayedJobs.length === 0 && (
              <section style={css.card}>
                <p>{recommendedTab
                  ? 'No jobs currently match your saved skills and selected filters. You can browse all opportunities or update your skills in My Profile.'
                  : 'No opportunities match your search. Try another skill or field of interest.'}</p>
                {recommendedTab && <Link href="/dashboard/opportunities">Browse all opportunities</Link>}
              </section>
            )}
{displayedJobs.map(job => (
              <section
                key={job.id}
                style={css.card}
              >
                <span style={css.tag}>
                  {job.type} - {job.status}
                </span>

                <h3>{job.title}</h3>
                {user.role === 'SEEKER' && recommendedTab && (() => {
                  const recommendation = recommendedMatches.find(match => match.job.id === job.id);
                  return recommendation ? (
                    <p style={{padding:'9px 12px', borderRadius:10, background:'#e8f7f1', color:'#07664e', fontSize:14}}>
                      <strong>{recommendation.score}% required-skill overlap.</strong>{' '}
                      Matched: {recommendation.matchedSkills.join(', ') || 'None'}.
                    </p>
                  ) : null;
                })()}

                <p>
                  <b>{job.company}</b>
                  {' - '}
                  {job.location}
                </p>

                <p>{job.description}</p>

                <p style={{ fontSize: 14 }}>
                  <b>Experience:</b>{' '}
                  {({
                    NONE: 'No experience required',
                    ENTRY: 'Entry level',
                    JUNIOR: 'Junior',
                    MID: 'Mid-level',
                    SENIOR: 'Senior'
                  } as Record<string, string>)[job.experienceLevel] ||
                    'Entry level'}
                  {' | '}
                  <b>Minimum years:</b>{' '}
                  {job.minimumExperienceYears ?? 0}
                  {' | '}
                  <b>Education:</b>{' '}
                  {({
                    ANY: 'No qualification required',
                    MATRIC: 'Matric / Grade 12',
                    CERTIFICATE: 'Certificate',
                    DIPLOMA: 'Diploma',
                    DEGREE: 'Degree',
                    POSTGRAD: 'Postgraduate'
                  } as Record<string, string>)[job.educationRequirement] ||
                    'No qualification required'}
                </p>

                <small>
                  Skills: {job.skills || 'Not specified'}
                </small>

                <div style={{ marginTop: 15 }}>
                  {user.role === 'SEEKER' && (
                    <button
                      type="button"
                      style={{
                        ...css.button,
                        ...(applications.some(
                          application => Number(application.jobId) === Number(job.id)
                        )
                          ? {
                              background: '#e2e8f0',
                              color: '#475569',
                              cursor: 'not-allowed'
                            }
                          : {})
                      }}
                      disabled={applications.some(
                        application => Number(application.jobId) === Number(job.id)
                      )}
                      onClick={() => {
                        if (!canApply) {
                          setMessage('Complete and save your profile before applying: ' + missingProfileFields.join(', '));
                          void router.push('/dashboard/profile');
                          return;
                        }
                        void action('/api/jobs/' + job.id + '/apply');
                      }}
                    >
                      {applications.some(
                        application => Number(application.jobId) === Number(job.id)
                      )
                        ? 'Already Applied'
                        : !canApply ? 'Complete profile to apply' : 'Apply now'}
                    </button>
                  )}

                  {user.role === 'EMPLOYER' && job.status !== 'CLOSED' && (
  <button
    type="button"
    style={{
      ...css.button,
      background: '#9f3345',
      marginRight: 10
    }}
    onClick={() => {
      if (
        window.confirm(
          'Close this opportunity? Job seekers will no longer see it or be able to apply. Existing applications will be kept.'
        )
      ) {
        void action(
          '/api/jobs/' + job.id + '/close',
          'PATCH'
        );
      }
    }}
  >
    Close Opportunity
  </button>
)}
{user.role === 'ADMIN' &&
                    job.status === 'PENDING' && (
                      <>
                        <button
                          style={css.button}
                          onClick={() =>
                            void action(
                              '/api/jobs/' +
                                job.id +
                                '/verify',
                              'PATCH',
                              { status: 'APPROVED' }
                            )
                          }
                        >
                          Approve
                        </button>

                        <button
                          style={{
                            ...css.button,
                            background: '#9f3345'
                          }}
                          onClick={() =>
                            void action(
                              '/api/jobs/' +
                                job.id +
                                '/verify',
                              'PATCH',
                              { status: 'REJECTED' }
                            )
                          }
                        >
                          Reject
                        </button>
                      </>
                    )}
                </div>
              </section>
            ))}
              </>
            )}
            {isJobsSection && user.role === 'ADMIN' && (
              <div className="sb-admin-workspace">
                <div className="sb-admin-queue-heading">
                  <div>
                    <h2>Awaiting approval</h2>
                    <p>Review new employer submissions before job seekers can see them.</p>
                  </div>
                  <span className="sb-admin-count">{jobs.filter(job => job.status === 'PENDING').length} pending</span>
                </div>
                {jobs.filter(job => job.status === 'PENDING').length === 0 && (
                  <div className="sb-admin-empty" role="status">
                    <strong>All caught up</strong>
                    <p>There are no opportunities waiting for review. New employer submissions will appear here.</p>
                  </div>
                )}
                {jobs.filter(job => job.status === 'PENDING').map(job => (
                  <AdminOpportunityCard
                    key={job.id}
                    job={job}
                    onDecision={(id, status) => void action('/api/jobs/' + id + '/verify', 'PATCH', { status })}
                  />
                ))}
                <details className="sb-admin-reviewed">
                  <summary>Previously reviewed and closed opportunities ({jobs.filter(job => job.status !== 'PENDING').length})</summary>
                  <div className="sb-admin-reviewed-body">
                    {jobs.filter(job => job.status !== 'PENDING').length === 0 ? (
                      <p>No previous decisions yet.</p>
                    ) : jobs.filter(job => job.status !== 'PENDING').map(job => (
                      <AdminOpportunityCard key={job.id} job={job} onDecision={() => {}} />
                    ))}
                  </div>
                </details>
              </div>
            )}
            {isApplicationsSection && (
              <>
                <div style={{marginBottom: 18}}>
                  <h2 style={{margin: '0 0 7px'}}>
                    {user.role === 'EMPLOYER' ? 'Review applicants' : user.role === 'ADMIN' ? 'Application activity' : 'My applications'}
                  </h2>
                  {user.role === 'EMPLOYER' && (
                    <p style={{color: '#52647a', margin: 0, fontSize: 14}}>
                      {applications.length} {applications.length === 1 ? 'application' : 'applications'} across your opportunities. Ranked by job match within each vacancy.
                    </p>
                  )}
                  {user.role === 'ADMIN' && (
                    <p style={{color: '#52647a', margin: 0, fontSize: 14}}>
                      Platform-wide activity: {applications.length} {applications.length === 1 ? 'application' : 'applications'}. Employer hiring decisions are shown for monitoring only.
                    </p>
                  )}
                </div>

                {applications.length === 0 && (
                  <section style={css.card}>No applications yet.</section>
                )}

                {user.role === 'EMPLOYER' && applications.length > 0 && (
                  <details className="sb-applicant-filters" style={css.card}>
                    <summary>Search and filter applicants</summary>
                    <div className="sb-applicant-filter-body">
                      <p style={{fontSize: 13, color: '#52647a', marginTop: 0}}>
                        Filter applicants by skills, education, location and status. Private street addresses are never searchable.
                      </p>
                      <div className="sb-applicant-filter-grid">
                        <label>Skill
                          <input type="search" placeholder="e.g. Python, SQL"
                            value={applicantFilters.skillQuery}
                            onChange={e => setApplicantFilters(p => ({...p, skillQuery: e.target.value}))} />
                        </label>
                        <label>University or institution
                          <input type="search" placeholder="e.g. UWC"
                            value={applicantFilters.universityQuery}
                            onChange={e => setApplicantFilters(p => ({...p, universityQuery: e.target.value}))} />
                        </label>
                        <label>City, suburb or province
                          <input type="search" placeholder="e.g. Cape Town"
                            value={applicantFilters.locationQuery}
                            onChange={e => setApplicantFilters(p => ({...p, locationQuery: e.target.value}))} />
                        </label>
                        <label>Required skills matched
                          <select value={applicantFilters.skills}
                            onChange={e => setApplicantFilters(p => ({...p, skills: e.target.value}))}>
                            <option value="0">Any</option>
                            <option value="1">At least 1</option>
                            <option value="2">At least 2</option>
                            <option value="3">At least 3</option>
                            <option value="4">At least 4</option>
                          </select>
                        </label>
                        <label>Qualification
                          <select value={applicantFilters.education}
                            onChange={e => setApplicantFilters(p => ({...p, education: e.target.value}))}>
                            <option value="ANY">Any</option>
                            <option value="Matric">Matric</option>
                            <option value="Certificate">Certificate</option>
                            <option value="Diploma">Diploma</option>
                            <option value="Degree">Degree</option>
                          </select>
                        </label>
                        <label>Minimum experience
                          <select value={applicantFilters.experience}
                            onChange={e => setApplicantFilters(p => ({...p, experience: e.target.value}))}>
                            <option value="0">Any</option>
                            <option value="1">1+ years</option>
                            <option value="2">2+ years</option>
                            <option value="3">3+ years</option>
                            <option value="5">5+ years</option>
                          </select>
                        </label>
                        <label>Minimum academic average
                          <select value={applicantFilters.academicAverage}
                            onChange={e => setApplicantFilters(p => ({...p, academicAverage: e.target.value}))}>
                            <option value="0">Any</option>
                            <option value="50">50%+</option>
                            <option value="60">60%+</option>
                            <option value="70">70%+</option>
                            <option value="75">75%+</option>
                            <option value="80">80%+</option>
                          </select>
                        </label>
                        <label>Application status
                          <select value={applicantFilters.status}
                            onChange={e => setApplicantFilters(p => ({...p, status: e.target.value}))}>
                            <option value="ALL">All statuses</option>
                            <option value="APPLIED">Applied</option>
                            <option value="SHORTLISTED">Shortlisted</option>
                            <option value="ACCEPTED">Accepted</option>
                            <option value="DECLINED">Declined</option>
                          </select>
                        </label>
                      </div>
                      <button type="button" className="sb-applicant-action"
                        style={{marginTop: 16}}
                        onClick={() => setApplicantFilters({
                          skills: '0', education: 'ANY', experience: '0',
                          academicAverage: '0', status: 'ALL', skillQuery: '',
                          universityQuery: '', locationQuery: ''
                        })}>
                        Clear filters
                      </button>
                    </div>
                  </details>
                )}

                {user.role === 'EMPLOYER' ? (
                  <>
                    {employerJobGroups.map(group => (
                      <section key={group.job.id} className="sb-applicant-group">
                        <div className="sb-applicant-group-header">
                          <h3>{group.job.title}</h3>
                          <span className="sb-applicant-count">
                            {group.totalApplicants} {group.totalApplicants === 1 ? 'applicant' : 'applicants'}
                          </span>
                        </div>
                        {group.applicants.length === 0 && (
                          <p style={{color: '#52647a', fontSize: 14}}>No applicants match these filters.</p>
                        )}
                        {group.applicants.map(({application, match}, index) => {
                          const applicantSkills = sortedSkills(application.seeker?.skills || '');
                          const applicantArea = publicProfileLocation(application.seeker || {});
                          return (
                            <article className="sb-applicant-card" key={application.id}>
                              <div className="sb-applicant-card-top">
                                <div className="sb-applicant-identity">
                                  <span className="sb-applicant-rank" aria-label={`Rank ${index + 1}`}>{index + 1}</span>
                                  <div style={{minWidth: 0}}>
                                    <div className="sb-applicant-name">{application.seeker?.name || 'Applicant'}</div>
                                    <span className={`sb-applicant-status sb-status-${application.status.toLowerCase()}`}>
                                      {application.status.toLowerCase()}
                                    </span>
                                    {index === 0 && match.score !== null && (
                                      <span className="sb-applicant-status" style={{marginLeft: 6, background: '#dcfce7', color: '#166534'}}>Top match</span>
                                    )}
                                  </div>
                                </div>
                                <div className="sb-applicant-score" aria-label="Job match score">
                                  <strong>{match.score === null ? 'N/A' : `${match.score}%`}</strong>
                                  <span>Job match</span>
                                </div>
                              </div>
                              <div className="sb-applicant-meta">
                                <span>{match.matchedSkills.length} of {match.requiredSkillsCount} required skills matched</span>
                                {application.seeker?.university && <span>{application.seeker.university}</span>}
                                {applicantArea && <span>{applicantArea}</span>}
                              </div>
                              {applicantSkills.length > 0 && (
                                <div className="sb-applicant-skills" aria-label="Applicant skills">
                                  {applicantSkills.slice(0, 5).map(skill => (
                                    <span key={skill} className="sb-applicant-skill">{skill}</span>
                                  ))}
                                  {applicantSkills.length > 5 && <span className="sb-applicant-skill">+{applicantSkills.length - 5} more</span>}
                                </div>
                              )}
                              {(!match.educationKnown || !match.experienceKnown) && (
                                <p style={{fontSize: 12, color: '#92400e', marginBottom: 0}}>
                                  Partial assessment: qualification or experience details are unavailable.
                                </p>
                              )}
                              <div className="sb-applicant-actions">
                                <button type="button" className="sb-applicant-action sb-applicant-action-primary"
                                  disabled={loadingApplicant || !application.seeker?.id}
                                  onClick={() => { const seekerId = application.seeker?.id; if (seekerId) void viewApplicantProfile(seekerId); }}>
                                  {loadingApplicant && selectedApplicantId === application.seeker?.id ? 'Opening...' : 'View profile'}
                                </button>
                                <button type="button" className="sb-applicant-action"
                                  disabled={application.status === 'SHORTLISTED'}
                                  onClick={() => void action('/api/applications/' + application.id, 'PATCH', {status: 'SHORTLISTED'})}>
                                  Shortlist
                                </button>
                                <button type="button" className="sb-applicant-action"
                                  disabled={application.status === 'ACCEPTED'}
                                  onClick={() => void action('/api/applications/' + application.id, 'PATCH', {status: 'ACCEPTED'})}>
                                  Accept
                                </button>
                                <button type="button" className="sb-applicant-action sb-applicant-action-danger"
                                  disabled={application.status === 'DECLINED'}
                                  onClick={() => void action('/api/applications/' + application.id, 'PATCH', {status: 'DECLINED'})}>
                                  Decline
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </section>
                    ))}
                    {selectedApplicant && (
                      <div className="sb-applicant-modal">
                        <button type="button" className="sb-applicant-modal-backdrop"
                          aria-label="Close applicant profile" onClick={() => {setSelectedApplicant(null);setSelectedApplicantId(null);}} />
                        <div className="sb-applicant-modal-panel" role="dialog" aria-modal="true" aria-labelledby="sb-applicant-modal-title">
                          <div className="sb-applicant-modal-header">
                            <h2 id="sb-applicant-modal-title">Applicant profile</h2>
                            <button type="button" className="sb-applicant-action" autoFocus
                              onClick={() => {setSelectedApplicant(null);setSelectedApplicantId(null);}}>
                              Close ×
                            </button>
                          </div>
                          <div className="sb-applicant-modal-body">
                            <CandidateProfileView
                              profile={selectedApplicant.profile}
                              certificates={selectedApplicant.certificates}
                              experience={selectedApplicant.experience || []}
                              onViewCertificate={id => void viewCertificate(id)}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : user.role === 'ADMIN' ? (
                  <div className="sb-admin-activity-list">
                    {applications.map(application => (
                      <article key={application.id} className="sb-admin-activity-card">
                        <div className="sb-admin-activity-header">
                          <strong>{application.seeker?.name || 'Applicant'}</strong>
                          <span className={`sb-admin-status sb-admin-${application.status.toLowerCase()}`}>
                            {application.status.toLowerCase()}
                          </span>
                        </div>
                        <h3>{application.Job?.title || 'Opportunity'}</h3>
                        {application.Job?.company && <p>{application.Job.company}</p>}
                        <p>Application #{application.id}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  applications.map(application => (
                    <section key={application.id} style={css.card}>
                      <b>{application.Job?.title}</b>{' - '}
                      <span style={css.tag}>{application.status}</span>
                      {user.role === 'SEEKER' && application.status === 'APPLIED' && (
                        <button type="button" style={{...css.button, background:'#b91c1c', marginTop: 10}}
                          onClick={() => {
                            if (window.confirm('Withdraw this application?')) {
                              void action('/api/applications/' + application.id, 'DELETE');
                            }
                          }}>
                          Withdraw Application
                        </button>
                      )}
                    </section>
                  ))
                )}
              </>
            )}
            </div>
          </div>
        )}{message && (
          <div
            role="status"
            style={{
              ...css.card,
              background: '#e9f7f2',
              position: 'fixed',
              bottom: 16,
              right: 16,
              width: 'calc(100% - 32px)',
              maxWidth: 360,
              margin: 0,
              padding: '12px 16px',
              zIndex: 90,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              boxShadow: '0 10px 30px #14233822'
            }}
          >
            {message}

            <button
              onClick={() => setMessage('')}
              style={{
                border: 0,
                background: 'transparent',
                cursor: 'pointer',
                flexShrink: 0,
                padding: 4,
                fontSize: 16
              }}
              aria-label="Dismiss message"
            >
              X
            </button>
          </div>
        )}
          </>
        )}
      </main>
    </div>
  );
}
