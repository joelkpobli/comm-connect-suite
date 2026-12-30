import { queryOptions } from '@tanstack/react-query';
import { getMotionJobs } from './motion-transfer.functions';
export const motionJobsQuery = queryOptions({ queryKey: ['motion-jobs'], queryFn: () => getMotionJobs(), staleTime: 1000 });
