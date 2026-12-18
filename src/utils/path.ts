/** 拼接库内路径，统一处理根目录下的条目。 */
export function joinVaultPath(folder: string | undefined, name: string): string {
  return folder ? `${folder}/${name}` : name;
}

/** 获取库内路径的父目录。 */
export function getParentPath(path: string): string {
  const slash = path.lastIndexOf("/");
  return slash < 0 ? "" : path.slice(0, slash);
}
