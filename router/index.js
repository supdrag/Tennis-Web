import { createRouter, createWebHistory } from 'vue-router';
import AppLayout from '@/layouts/AppLayout.vue';
import { resolveHomePath, SESSION_STORAGE_KEY } from '@/store/session';

const LoginView = () => import('@/views/common/LoginView.vue');
const RegisterView = () => import('@/views/common/RegisterView.vue');
const DashboardView = () => import('@/views/student/DashboardView.vue');
const MonitorView = () => import('@/views/student/MonitorView.vue');
const ReportView = () => import('@/views/student/ReportView.vue');
const HistoryView = () => import('@/views/student/HistoryView.vue');
const JoinClassView = () => import('@/views/student/JoinClassView.vue');
const ApplicationStatusView = () => import('@/views/student/ApplicationStatusView.vue');
const ProfileView = () => import('@/views/student/ProfileView.vue');
const TeacherDashboardView = () => import('@/views/teacher/TeacherDashboardView.vue');
const ClassListView = () => import('@/views/teacher/ClassListView.vue');
const ClassDetailView = () => import('@/views/teacher/ClassDetailView.vue');
const ApplicationReviewView = () => import('@/views/teacher/ApplicationReviewView.vue');
const StudentListView = () => import('@/views/teacher/StudentListView.vue');
const StudentDetailView = () => import('@/views/teacher/StudentDetailView.vue');
const TeacherReportView = () => import('@/views/teacher/TeacherReportView.vue');

const routes = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: {
      guestOnly: true
    }
  },
  {
    path: '/register',
    name: 'register',
    component: RegisterView,
    meta: {
      guestOnly: true
    }
  },
  {
    path: '/',
    component: AppLayout,
    meta: {
      requiresAuth: true
    },
    children: [
      {
        path: '',
        name: 'student-dashboard',
        component: DashboardView,
        meta: {
          roles: ['student']
        }
      },
      {
        path: 'monitor',
        name: 'monitor',
        component: MonitorView,
        meta: {
          roles: ['student']
        }
      },
      {
        path: 'report/:id',
        name: 'report',
        component: ReportView,
        meta: {
          roles: ['student']
        }
      },
      {
        path: 'history',
        name: 'history',
        component: HistoryView,
        meta: {
          roles: ['student']
        }
      },
      {
        path: 'class/join',
        name: 'join-class',
        component: JoinClassView,
        meta: {
          roles: ['student']
        }
      },
      {
        path: 'class/applications',
        name: 'application-status',
        component: ApplicationStatusView,
        meta: {
          roles: ['student']
        }
      },
      {
        path: 'profile',
        name: 'profile',
        component: ProfileView,
        meta: {
          roles: ['student', 'teacher']
        }
      },
      {
        path: 'teacher',
        name: 'teacher-dashboard',
        component: TeacherDashboardView,
        meta: {
          roles: ['teacher']
        }
      },
      {
        path: 'teacher/classes',
        name: 'teacher-classes',
        component: ClassListView,
        meta: {
          roles: ['teacher']
        }
      },
      {
        path: 'teacher/classes/:classId',
        name: 'teacher-class-detail',
        component: ClassDetailView,
        meta: {
          roles: ['teacher']
        }
      },
      {
        path: 'teacher/classes/:classId/applications',
        name: 'teacher-class-applications',
        component: ApplicationReviewView,
        meta: {
          roles: ['teacher']
        }
      },
      {
        path: 'teacher/students',
        name: 'teacher-students',
        component: StudentListView,
        meta: {
          roles: ['teacher']
        }
      },
      {
        path: 'teacher/students/:studentId',
        name: 'teacher-student-detail',
        component: StudentDetailView,
        meta: {
          roles: ['teacher']
        }
      },
      {
        path: 'teacher/reports/:reportId',
        name: 'teacher-report',
        component: TeacherReportView,
        meta: {
          roles: ['teacher']
        }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  }
});

function safeReadSessionFromStorage() {
  const raw = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!raw) return {};

  try {
    return JSON.parse(raw) || {};
  } catch (error) {
    // Storage can be mutated by other tabs or by manual edits; treat as logged out.
    localStorage.removeItem(SESSION_STORAGE_KEY);
    return {};
  }
}

router.beforeEach((to) => {
  const raw = safeReadSessionFromStorage();
  const token = raw.token;
  const sessionId = raw.sessionId;
  const user = raw.user;
  const role = user?.role;
  const hasAuthTuple = Boolean(token && sessionId && user);
  const requiresAuth = to.matched.some((record) => record.meta?.requiresAuth);
  const guestOnly = to.matched.some((record) => record.meta?.guestOnly);
  const allowedRoles = to.matched
    .map((record) => record.meta?.roles)
    .find((roles) => Array.isArray(roles) && roles.length > 0);

  if (guestOnly && hasAuthTuple) {
    return resolveHomePath(role);
  }

  if (requiresAuth && !hasAuthTuple) {
    return '/login';
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return resolveHomePath(role);
  }

  return true;
});

export default router;
